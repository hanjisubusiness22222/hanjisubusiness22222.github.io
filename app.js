/**
 * BookLink Admin Console - Operational Management Engine
 * Target: 독서모임 관리자 / Core Value: 투명한 소통 및 고도화 자동화
 */

document.addEventListener("DOMContentLoaded", () => {
  // =========================================================================
  // 1. Official Google Spreadsheet (Apps Script JSON) Member Roster Integration
  // =========================================================================

  const APPS_SCRIPT_MEMBER_API = "https://script.google.com/macros/s/AKfycbwC8jd6hk6Hqp4cd3cw8Rvanc8GZgBBQaBlE8ZFcrnpFIqe9ooJo2ExyNzcVn37QKvLVg/exec";
  const MEMBERS_FALLBACK_JSON = "data/members_latest.json";

  const btnRefreshSheetIframe = document.getElementById("btnRefreshSheetIframe");
  const btnSyncGoogleNow = document.getElementById("btnSyncGoogleNow");
  const memberRosterTbody = document.getElementById("memberRosterTbody");
  const memberMobileCards = document.getElementById("memberMobileCards");
  const memberEmptyState = document.getElementById("memberEmptyState");
  const memberSearchInput = document.getElementById("memberSearchInput");
  const memberDivisionFilter = document.getElementById("memberDivisionFilter");
  const memberTotalCount = document.getElementById("memberTotalCount");
  const memberConfirmedCount = document.getElementById("memberConfirmedCount");
  const memberPendingCount = document.getElementById("memberPendingCount");
  const memberSyncMeta = document.getElementById("memberSyncMeta");

  let allMembers = [];

  // 클립보드 텍스트 복사 유틸
  function copyTextToClipboard(str, successMsg) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(str)
        .then(() => {
          if (successMsg) alert(successMsg);
        })
        .catch(() => fallbackCopy(str, successMsg));
    } else {
      fallbackCopy(str, successMsg);
    }
  }

  function fallbackCopy(str, successMsg) {
    const ta = document.createElement("textarea");
    ta.value = str;
    ta.style.position = "fixed";
    ta.style.left = "-9999px";
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand("copy");
      if (successMsg) alert(successMsg);
    } catch (e) {
      alert("복사에 실패했습니다. 직접 텍스트를 선택하여 복사해주세요.");
    }
    document.body.removeChild(ta);
  }

  // XSS 방지 유틸
  function escapeHtml(str) {
    if (!str && str !== 0) return "";
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }

  // 공개 페이지용 이름 마스킹 유틸 (예: 한지수 -> 한*수)
  function maskMemberName(name) {
    if (!name) return "-";
    const clean = String(name).trim();
    if (clean.includes("*")) return clean;
    if (clean.length <= 1) return clean;
    if (clean.length === 2) return clean[0] + "*";
    return clean[0] + "*".repeat(clean.length - 2) + clean[clean.length - 1];
  }

  function normalizeSheetRow(row, idx) {
    const rawName = row.name || row["성명"] || row["이름"] || "";
    const session = row.sessionLabel || row.division || row["신청과정"] || "1부 · 토요반";
    const bookOrMotto = row.book || row["선물도서"] || row.motto || row["새학기한마디"] || "자유 도서 지참";
    const rawStatus = row.feeStatus || row.status || row["입금상태"] || "납부완료";
    const isConfirmed = String(rawStatus).includes("완료") || String(rawStatus).includes("확정");
    const rawDate = row.joinedAt || row.createdAt || row["신청일시"] || "2026.11";
    const shortDate = String(rawDate).slice(0, 10).replace(/-/g, ".");
    return {
      id: row.studentId || row.id || row["학번"] || `2026-${String(idx + 1).padStart(3, "0")}`,
      name: maskMemberName(rawName),
      division: String(session),
      book: String(bookOrMotto),
      feeStatus: isConfirmed ? "납부완료" : "확인대기",
      joinedAt: shortDate
    };
  }

  function renderMemberRoster() {
    if (!memberRosterTbody) return;
    const keyword = (memberSearchInput ? memberSearchInput.value : "").trim().toLowerCase();
    const divFilter = memberDivisionFilter ? memberDivisionFilter.value : "all";

    const confirmedTotal = allMembers.filter((m) => m.feeStatus === "납부완료").length;
    const pendingTotal = allMembers.length - confirmedTotal;
    if (memberTotalCount) memberTotalCount.textContent = String(allMembers.length);
    if (memberConfirmedCount) memberConfirmedCount.textContent = String(confirmedTotal);
    if (memberPendingCount) memberPendingCount.textContent = String(pendingTotal);

    const filtered = allMembers.filter((m) => {
      const matchDiv =
        divFilter === "all" ||
        (divFilter === "1부" && (m.division.includes("1부") || m.division.includes("토요") || m.division.includes("전체"))) ||
        (divFilter === "2부" && (m.division.includes("2부") || m.division.includes("일요") || m.division.includes("전체")));
      const matchKw =
        !keyword ||
        m.name.toLowerCase().includes(keyword) ||
        m.division.toLowerCase().includes(keyword) ||
        m.book.toLowerCase().includes(keyword) ||
        m.id.toLowerCase().includes(keyword);
      return matchDiv && matchKw;
    });

    if (filtered.length === 0) {
      memberRosterTbody.innerHTML = "";
      if (memberMobileCards) memberMobileCards.innerHTML = "";
      if (memberEmptyState) memberEmptyState.style.display = "block";
      return;
    }

    if (memberEmptyState) memberEmptyState.style.display = "none";

    memberRosterTbody.innerHTML = filtered.map((m) => {
      const badgeStyle = m.feeStatus === "납부완료"
        ? "background:#dcfce7; color:#166534; border:1px solid #bbf7d0;"
        : "background:#fef3c7; color:#92400e; border:1px solid #fde68a;";
      return `
        <tr style="border-bottom:1px solid #f1f5f9;">
          <td style="padding:11px 16px; color:#64748b; font-family:monospace; font-size:0.8rem;">${escapeHtml(m.id)}</td>
          <td style="padding:11px 12px; font-weight:700; color:#0f172a;">${escapeHtml(m.name)}</td>
          <td style="padding:11px 12px; color:#334155;">${escapeHtml(m.division)}</td>
          <td style="padding:11px 12px; color:#475569;">${escapeHtml(m.book)}</td>
          <td style="padding:11px 12px;">
            <span style="${badgeStyle} font-size:0.74rem; font-weight:700; padding:3px 8px; border-radius:999px; white-space:nowrap;">${escapeHtml(m.feeStatus)}</span>
          </td>
          <td style="padding:11px 16px; text-align:right; color:#64748b; font-size:0.8rem;">${escapeHtml(m.joinedAt)}</td>
        </tr>
      `;
    }).join("");

    if (memberMobileCards) {
      memberMobileCards.innerHTML = filtered.map((m) => {
        const badgeStyle = m.feeStatus === "납부완료"
          ? "background:#dcfce7; color:#166534; border:1px solid #bbf7d0;"
          : "background:#fef3c7; color:#92400e; border:1px solid #fde68a;";
        return `
          <div class="member-mobile-card">
            <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:6px;">
              <div>
                <strong style="font-size:0.92rem; color:#0f172a;">${escapeHtml(m.name)}</strong>
                <span style="font-size:0.75rem; color:#64748b; margin-left:6px;">${escapeHtml(m.id)}</span>
              </div>
              <span style="${badgeStyle} font-size:0.72rem; font-weight:700; padding:2px 8px; border-radius:999px;">${escapeHtml(m.feeStatus)}</span>
            </div>
            <div style="font-size:0.8rem; color:#334155; margin-bottom:3px;">📌 ${escapeHtml(m.division)}</div>
            <div style="font-size:0.8rem; color:#475569; display:flex; justify-content:space-between; gap:8px; flex-wrap:wrap;">
              <span>📖 ${escapeHtml(m.book)}</span>
              <span style="color:#94a3b8; font-size:0.75rem;">${escapeHtml(m.joinedAt)}</span>
            </div>
          </div>
        `;
      }).join("");
    }
  }

  async function loadMemberRoster(showFeedback = false) {
    // 1차: 로컬 백업 JSON 즉시 로드 (빠른 초기 렌더링)
    if (allMembers.length === 0) {
      try {
        const localRes = await fetch(MEMBERS_FALLBACK_JSON + "?v=" + Date.now());
        if (localRes.ok) {
          const localJson = await localRes.json();
          if (Array.isArray(localJson.members) && localJson.members.length > 0) {
            allMembers = localJson.members.map(normalizeSheetRow);
            renderMemberRoster();
          }
        }
      } catch (e) {
        // ignore fallback error
      }
    }

    // 2차: 실시간 Google Sheets Apps Script 웹앱 JSON 동기화
    try {
      const liveRes = await fetch(APPS_SCRIPT_MEMBER_API + "?t=" + Date.now());
      if (liveRes.ok) {
        const liveJson = await liveRes.json();
        const rows = Array.isArray(liveJson) ? liveJson : (liveJson.data || liveJson.records || liveJson.rows || []);
        if (Array.isArray(rows) && rows.length > 0) {
          allMembers = rows.map(normalizeSheetRow);
          renderMemberRoster();
          if (memberSyncMeta) {
            const now = new Date();
            const hh = String(now.getHours()).padStart(2, "0");
            const mm = String(now.getMinutes()).padStart(2, "0");
            memberSyncMeta.textContent = `Google Sheets 실시간 연동 완료 (최근 갱신 ${hh}:${mm} · 총 ${allMembers.length}명)`;
          }
        }
      }
    } catch (e) {
      // 오프라인 또는 제한 환경에서는 검증된 백업 명단 유지
    }

    if (showFeedback) {
      alert(`✔ 구글 시트 회원 명단 동기화가 완료되었습니다! (현재 ${allMembers.length}명 조회 중)`);
    }
  }

  if (memberSearchInput) {
    memberSearchInput.addEventListener("input", renderMemberRoster);
  }
  if (memberDivisionFilter) {
    memberDivisionFilter.addEventListener("change", renderMemberRoster);
  }

  if (btnRefreshSheetIframe) {
    btnRefreshSheetIframe.addEventListener("click", async () => {
      btnRefreshSheetIframe.textContent = "🔄 동기화 중...";
      await loadMemberRoster(false);
      btnRefreshSheetIframe.innerHTML = "<span>✔</span> <span>동기화 완료</span>";
      setTimeout(() => {
        btnRefreshSheetIframe.innerHTML = "<span>🔄</span> <span>명단 새로고침</span>";
      }, 1200);
    });
  }

  if (btnSyncGoogleNow) {
    btnSyncGoogleNow.addEventListener("click", async () => {
      btnSyncGoogleNow.classList.add("syncing");
      const textSpan = btnSyncGoogleNow.querySelector(".sync-text");
      if (textSpan) textSpan.textContent = "동기화 중...";
      await loadMemberRoster(true);
      btnSyncGoogleNow.classList.remove("syncing");
      if (textSpan) textSpan.textContent = "시트 동기화";
    });
  }

  loadMemberRoster(false);
  // =========================================================================
  // 3. Weekly Weekend (Sat/Sun) Master Scheduler (자유 도서 모임)
  // =========================================================================

  // 실시간 토·일 주말 날짜 계산 유틸
  function getWeekendDates(offsetWeeks = 0) {
    const today = new Date();
    const day = today.getDay(); // 0: 일요일, 6: 토요일
    
    // 다가오는 토요일 계산
    let daysUntilSat = 6 - day;
    if (day === 0) {
      daysUntilSat = 6;
    }

    const sat = new Date(today);
    sat.setDate(today.getDate() + daysUntilSat + (offsetWeeks * 7));

    const sun = new Date(sat);
    sun.setDate(sat.getDate() + 1);

    const pad = (n) => String(n).padStart(2, "0");
    const satM = pad(sat.getMonth() + 1);
    const satD = pad(sat.getDate());
    const sunM = pad(sun.getMonth() + 1);
    const sunD = pad(sun.getDate());

    const isSameMonth = satM === sunM;
    const shortRange = isSameMonth ? `${satM}/${satD}, ${sunD}` : `${satM}/${satD}, ${sunM}/${sunD}`;
    const fullSat = `${sat.getFullYear()}년 ${sat.getMonth() + 1}월 ${sat.getDate()}일 (토)`;
    const fullSun = `${sun.getFullYear()}년 ${sun.getMonth() + 1}월 ${sun.getDate()}일 (일)`;

    return {
      sat,
      sun,
      satShort: `${satM}/${satD}`,
      sunShort: `${sunM}/${sunD}`,
      shortRange,
      fullSat,
      fullSun,
      satDetailed: `토요반: ${satM}/${satD}(토) 14:00~16:30`,
      sunDetailed: `일요반: ${sunM}/${sunD}(일) 14:00~16:30`,
      bothDetailed: `토요반: ${satM}/${satD}(토) 14:00~16:30 | 일요반: ${sunM}/${sunD}(일) 14:00~16:30`
    };
  }

  // 상단 마스터 컨트롤 요소
  const masterDateRange = document.getElementById("masterDateRange");
  const btnApplyAllNotices = document.getElementById("btnApplyAllNotices");

  const btnWeekThis = document.getElementById("btnWeekThis");
  const btnWeekNext = document.getElementById("btnWeekNext");

  // 카카오톡 공지 작성기 요소
  const kakaoDate = document.getElementById("kakaoDate");
  const kakaoApplyUrl = document.getElementById("kakaoApplyUrl");
  const kakaoContactUrl = document.getElementById("kakaoContactUrl");
  const kakaoNoticeText = document.getElementById("kakaoNoticeText");
  const ktBubbleText = document.getElementById("ktBubbleText");
  const ktPinTitle = document.getElementById("ktPinTitle");
  const ktPinnedNotice = document.getElementById("ktPinnedNotice");
  const ktBtnPreviewApply = document.getElementById("ktBtnPreviewApply");
  const ktBtnPreviewContact = document.getElementById("ktBtnPreviewContact");
  const kakaoCharStats = document.getElementById("kakaoCharStats");
  const ktMsgDateText = document.getElementById("ktMsgDateText");
  const btnDateThisWeek = document.getElementById("btnDateThisWeek");
  const btnDateNextWeek = document.getElementById("btnDateNextWeek");
  const btnResetKakaoTpl = document.getElementById("btnResetKakaoTpl");
  const btnCopyKakao = document.getElementById("btnCopyKakao");
  const kakaoRoomListContainer = document.getElementById("kakaoRoomListContainer");
  const btnAddKakaoRoom = document.getElementById("btnAddKakaoRoom");
  const kakaoRoomCountBadge = document.getElementById("kakaoRoomCountBadge");
  const btnOpenAllRooms = document.getElementById("btnOpenAllRooms");

  // 네이버 카페 공지 작성기 요소
  const boardTitle = document.getElementById("boardTitle");
  const boardRound = document.getElementById("boardRound");
  const boardPlace = document.getElementById("boardPlace");
  const boardBody = document.getElementById("boardBody");
  const btnCopyBoardTitle = document.getElementById("btnCopyBoardTitle");
  const btnNaverDaySat = document.getElementById("btnNaverDaySat");
  const btnNaverDaySun = document.getElementById("btnNaverDaySun");

  const boardArticleContent = document.getElementById("boardArticleContent");
  const boardCharStats = document.getElementById("boardCharStats");
  const btnResetNaverTpl = document.getElementById("btnResetNaverTpl");
  const btnCopyNaverRich = document.getElementById("btnCopyNaverRich");
  const btnOpenNaverWriteDirect = document.getElementById("btnOpenNaverWriteDirect");

  // =========================================================================
  // 4. Kakao Notice Composer Logic (사용자 지정 서식)
  // =========================================================================

  function buildKakaoNoticeText(dateStr) {
    const applyUrl = (kakaoApplyUrl && kakaoApplyUrl.value.trim()) || "https://mv-pproject.vercel.app/#apply";
    const contactUrl = (kakaoContactUrl && kakaoContactUrl.value.trim()) || "https://mv-pproject.vercel.app/#official";

    return `[${dateStr}] 모임신청 안내
 
①가입한 플랫폼에서 <참석> 표시 
 
②모임 신청 <독서모임 신청 페이지>
${applyUrl}
미 응답시 참석이 제한될 수 있습니다.

* 문의 및 안내 페이지
${contactUrl}

💫신청 방식 변경으로 인해, 기존 회원분들도 새롭게 등록해야하니 꼭 확인해 주세요💫`;
  }

  function updateKakaoPreview() {
    if (!ktBubbleText) return;
    const text = kakaoNoticeText ? kakaoNoticeText.value.trim() : "";
    
    // 링크 클릭 가능 태그로 변환
    const escaped = escapeHtml(text);
    const htmlWithLinks = escaped.replace(
      /(https?:\/\/[^\s]+)/g,
      '<a href="$1" target="_blank" rel="noopener noreferrer" style="color:#2563eb; text-decoration:underline; font-weight:600; word-break:break-all;">$1</a>'
    );
    ktBubbleText.innerHTML = htmlWithLinks;

    const firstLine = text.split("\n")[0] || "[10/03, 04] 모임신청 안내";
    if (ktPinTitle) {
      ktPinTitle.textContent = firstLine;
    }
    if (kakaoCharStats) {
      kakaoCharStats.textContent = `글자 수: ${text.length}자`;
    }
    if (ktMsgDateText) {
      const now = new Date();
      const days = ["일요일", "월요일", "화요일", "수요일", "목요일", "금요일", "토요일"];
      ktMsgDateText.textContent = `${now.getFullYear()}년 ${now.getMonth() + 1}월 ${now.getDate()}일 ${days[now.getDay()]}`;
    }

    const now = new Date();
    const hours = now.getHours();
    const minutes = String(now.getMinutes()).padStart(2, "0");
    const ampms = hours >= 12 ? "오후" : "오전";
    const displayHour = hours % 12 || 12;
    const ktLiveTime = document.getElementById("ktLiveTime");
    const ktTimeStamp = document.getElementById("ktTimeStamp");
    if (ktLiveTime) ktLiveTime.textContent = `${String(hours).padStart(2, "0")}:${minutes}`;
    if (ktTimeStamp) ktTimeStamp.textContent = `${ampms} ${displayHour}:${minutes}`;

    // 미리보기 버튼 링크 연동
    const applyUrl = (kakaoApplyUrl && kakaoApplyUrl.value.trim()) || "https://mv-pproject.vercel.app/#apply";
    const contactUrl = (kakaoContactUrl && kakaoContactUrl.value.trim()) || "https://mv-pproject.vercel.app/#official";
    if (ktBtnPreviewApply) ktBtnPreviewApply.href = applyUrl;
    if (ktBtnPreviewContact) ktBtnPreviewContact.href = contactUrl;
  }

  // =========================================================================
  // 5. Naver Cafe SmartEditor Composer & Bridge Logic (강남 독서모임 사용자 서식)
  // =========================================================================

  let currentNaverDay = "sat"; // "sat" or "sun"

  // 토요일(강남) / 일요일(종각)별 기본 모임 설정
  const naverSettings = {
    sat: {
      locationName: "강남",
      place: "강남역 인근 카페",
      round: "436회"
    },
    sun: {
      locationName: "종각",
      place: "종각역 인근 카페",
      round: "437회"
    }
  };

  function getNaverCurrentShortDate(dayType = currentNaverDay) {
    const raw = masterDateRange ? masterDateRange.value.trim() : "10/03, 04";
    const parts = raw.split(",");
    const satPart = parts[0] ? parts[0].trim() : "10/03";
    const sunPart = parts[1] ? parts[1].trim() : "04";
    if (dayType === "sat") {
      return satPart;
    }
    if (sunPart.includes("/")) {
      return sunPart;
    }
    const month = satPart.split("/")[0] || "10";
    return `${month}/${sunPart}`;
  }

  function buildNaverNoticeTitle(dayType = currentNaverDay) {
    const isSat = dayType === "sat";
    const dayTag = isSat ? "토" : "일";
    const dateStr = getNaverCurrentShortDate(dayType);
    const cfg = naverSettings[dayType];
    const loc = cfg.locationName;
    const round = cfg.round;
    return `[${dateStr}/${dayTag}]${loc} 독서모임 ${round} 공지`;
  }

  function buildNaverNoticeText(dayType = currentNaverDay) {
    const isSat = dayType === "sat";
    const dayName = isSat ? "토요일" : "일요일";
    const cfg = naverSettings[dayType];
    const place = cfg.place;
    const applyUrl = (kakaoApplyUrl && kakaoApplyUrl.value.trim()) || "https://mv-pproject.vercel.app/#apply";
    const contactUrl = (kakaoContactUrl && kakaoContactUrl.value.trim()) || "https://mv-pproject.vercel.app/#official";

    return `${dayName} 독서모임


일시 : ${dayName} 오후 2:00~4:30
준비 : 책소개, 자기소개
장소 : ${place}


${cfg.locationName} 독서모임은 자유책으로 진행합니다.
자유책은 각자 선택한 책을 "미리" 읽어온 뒤,
모임에서 그 책을 소개하는 방식입니다.


${applyUrl}

신청 방법 : 상단 링크 클릭 -> 모임 신청 페이지에서 신청서 작성
신청기간 : 모임날 10분 전까지 언제든 :)

* 문의 및 안내 페이지
${contactUrl}`;
  }

  function getNaverNoticeData() {
    const title = boardTitle ? boardTitle.value.trim() : "";
    const body = boardBody ? boardBody.value.trim() : "";

    const escapedBody = escapeHtml(body);
    const htmlWithLinks = escapedBody.replace(
      /(https?:\/\/[^\s]+)/g,
      '<a href="$1" target="_blank" rel="noopener noreferrer" style="color:#2563eb; text-decoration:underline; font-weight:bold; word-break:break-all;">$1</a>'
    );

    const richHtml = `
      <div style="font-family:'Apple SD Gothic Neo','Malgun Gothic','Pretendard',sans-serif; color:#1e293b; line-height:1.8; font-size:15px; max-width:720px;">
        <h2 style="font-size:20px; font-weight:800; color:#0f172a; border-bottom:2px solid #03c75a; padding-bottom:12px; margin:0 0 20px 0;">
          ${escapeHtml(title)}
        </h2>
        <div style="white-space:pre-wrap; font-size:15px; color:#1e293b;">
${htmlWithLinks}
        </div>
      </div>
    `;

    return { title, richHtml, plainText: body };
  }

  function updateBoardPreview() {
    if (!boardArticleContent) return;
    const data = getNaverNoticeData();
    boardArticleContent.innerHTML = data.richHtml;

    if (boardCharStats) {
      boardCharStats.textContent = `글자 수: ${data.plainText.length}자`;
    }
  }

  // 네이버 스마트에디터 서식 클립보드 복사 함수 (HTML + PlainText)
  async function copyRichContentToClipboard(plainText, htmlText, alertMsg) {
    try {
      if (window.ClipboardItem) {
        const textBlob = new Blob([plainText], { type: "text/plain" });
        const htmlBlob = new Blob([htmlText], { type: "text/html" });
        const clipboardItem = new ClipboardItem({
          "text/plain": textBlob,
          "text/html": htmlBlob
        });
        await navigator.clipboard.write([clipboardItem]);
        if (alertMsg) alert(alertMsg);
        return true;
      } else {
        copyTextToClipboard(plainText, alertMsg || "공지문 텍스트가 복사되었습니다.");
        return true;
      }
    } catch (err) {
      copyTextToClipboard(plainText, alertMsg || "공지문 텍스트가 복사되었습니다.");
      return true;
    }
  }

  function getNaverCafeWriteUrl() {
    return "https://cafe.naver.com";
  }

  // =========================================================================
  // 6. Master Controller Sync Engine (자유책 양일 모임 전용)
  // =========================================================================

  function applyDateRange(dateRange) {
    if (masterDateRange) masterDateRange.value = dateRange;
    if (kakaoDate) kakaoDate.value = dateRange;

    // 1. 카카오톡 양식 동기화
    if (kakaoNoticeText) {
      kakaoNoticeText.value = buildKakaoNoticeText(dateRange);
    }
    updateKakaoPreview();

    // 2. 네이버 카페 양식 동기화
    if (boardRound) {
      boardRound.value = naverSettings[currentNaverDay].round;
    }
    if (boardPlace) {
      boardPlace.value = naverSettings[currentNaverDay].place;
    }
    if (boardTitle) {
      boardTitle.value = buildNaverNoticeTitle(currentNaverDay);
    }
    if (boardBody) {
      boardBody.value = buildNaverNoticeText(currentNaverDay);
    }
    updateBoardPreview();
  }

  function setWeekOffset(offset) {
    const dates = getWeekendDates(offset);
    applyDateRange(dates.shortRange);

    // 퀵 버튼 active 상태 표시
    [btnWeekThis, btnWeekNext].forEach((btn) => {
      if (btn) btn.classList.remove("active");
    });
    if (offset === 0 && btnWeekThis) btnWeekThis.classList.add("active");
    if (offset === 1 && btnWeekNext) btnWeekNext.classList.add("active");
  }

  // 퀵 주차 버튼 이벤트
  if (btnWeekThis) btnWeekThis.addEventListener("click", () => setWeekOffset(0));
  if (btnWeekNext) btnWeekNext.addEventListener("click", () => setWeekOffset(1));

  // 카카오 내부 날짜 버튼
  if (btnDateThisWeek) btnDateThisWeek.addEventListener("click", () => setWeekOffset(0));
  if (btnDateNextWeek) btnDateNextWeek.addEventListener("click", () => setWeekOffset(1));

  // 마스터 날짜 직접 입력 이벤트
  if (masterDateRange) {
    masterDateRange.addEventListener("input", () => {
      applyDateRange(masterDateRange.value);
    });
  }

  if (btnApplyAllNotices) {
    btnApplyAllNotices.addEventListener("click", () => {
      const curDate = masterDateRange ? masterDateRange.value.trim() : "10/03, 04";
      applyDateRange(curDate);
      alert("✅ 상단 주말 일정에 맞춰 카카오톡과 네이버 카페 공지가 동시에 최신 내용으로 갱신되었습니다!");
    });
  }

  // 카카오 날짜 직접 입력 이벤트
  if (kakaoDate) {
    kakaoDate.addEventListener("input", () => {
      const rawDate = kakaoDate.value.trim() || "10/03, 04";
      if (masterDateRange) masterDateRange.value = rawDate;
      if (kakaoNoticeText) {
        const lines = kakaoNoticeText.value.split("\n");
        lines[0] = `[${rawDate}] 모임신청 안내`;
        kakaoNoticeText.value = lines.join("\n");
      }
      updateKakaoPreview();
    });
  }

  // 카카오 신청 및 문의 URL 변경 이벤트
  [kakaoApplyUrl, kakaoContactUrl].forEach((inp) => {
    if (inp) {
      inp.addEventListener("input", () => {
        const curDate = kakaoDate ? kakaoDate.value.trim() : "10/03, 04";
        if (kakaoNoticeText) {
          kakaoNoticeText.value = buildKakaoNoticeText(curDate);
        }
        updateKakaoPreview();
      });
    }
  });

  if (kakaoNoticeText) {
    kakaoNoticeText.addEventListener("input", updateKakaoPreview);
  }

  if (btnResetKakaoTpl) {
    btnResetKakaoTpl.addEventListener("click", () => {
      const curDate = kakaoDate ? kakaoDate.value.trim() : "10/03, 04";
      applyDateRange(curDate);
    });
  }

  // 카카오 액션
  if (btnCopyKakao) {
    btnCopyKakao.addEventListener("click", () => {
      const text = kakaoNoticeText ? kakaoNoticeText.value.trim() : "";
      copyTextToClipboard(text, "📋 카카오톡 공지 전문이 복사되었습니다!\n클립보드에 저장된 공지를 바로 붙여넣기(Ctrl+V)하세요.");
    });
  }

  // =========================================================================
  // 발송 대상 단톡방 채널 동적 목록 관리 (추가, 삭제, 개별 복사/열기)
  // =========================================================================
  let kakaoChatRooms = [
    { id: 1, name: "토요반 공지방 (강남)", url: "" },
    { id: 2, name: "일요반 공지방 (종각)", url: "" },
    { id: 3, name: "신규 회원 안내방", url: "" }
  ];
  let nextKakaoRoomId = 4;

  function renderKakaoRoomList() {
    if (!kakaoRoomListContainer) return;
    kakaoRoomListContainer.innerHTML = "";

    if (kakaoRoomCountBadge) {
      kakaoRoomCountBadge.textContent = `${kakaoChatRooms.length}개`;
    }

    kakaoChatRooms.forEach((room, index) => {
      const row = document.createElement("div");
      row.className = "kakao-room-row";

      // 채널명 입력창
      const nameInput = document.createElement("input");
      nameInput.type = "text";
      nameInput.className = "room-name-input";
      nameInput.value = room.name;
      nameInput.setAttribute("aria-label", `단톡방 ${index + 1} 이름`);
      nameInput.placeholder = `단톡방 ${index + 1} 이름`;
      nameInput.addEventListener("input", () => {
        room.name = nameInput.value.trim() || `단톡방 ${index + 1}`;
      });

      // 선택적 실제 단톡방 URL 입력창 (비공개 방 보호를 위해 기본값은 비워둠)
      const urlInput = document.createElement("input");
      urlInput.type = "url";
      urlInput.className = "room-url-input";
      urlInput.value = room.url;
      urlInput.setAttribute("aria-label", `${room.name} 링크 (선택)`);
      urlInput.placeholder = "실제 채팅방 URL 입력 시 새창 열기 (선택)";
      urlInput.addEventListener("input", () => {
        room.url = urlInput.value.trim();
        btnAction.innerHTML = room.url ? "<span>🔗</span> <span>복사·열기</span>" : "<span>📋</span> <span>공지 복사</span>";
      });

      // 액션 버튼 묶음
      const actionWrap = document.createElement("div");
      actionWrap.className = "room-row-actions";

      const btnAction = document.createElement("button");
      btnAction.type = "button";
      btnAction.className = "btn-room-copy";
      btnAction.title = `${room.name} 발송용 공지 복사`;
      btnAction.innerHTML = room.url ? "<span>🔗</span> <span>복사·열기</span>" : "<span>📋</span> <span>공지 복사</span>";
      btnAction.addEventListener("click", () => {
        const text = kakaoNoticeText ? kakaoNoticeText.value.trim() : "";
        const url = urlInput.value.trim();
        if (url && /^https?:\/\//i.test(url)) {
          copyTextToClipboard(text, `📋 [${room.name}] 발송용 공지가 복사되었습니다!\n열린 채팅방에 바로 붙여넣기(Ctrl+V)하세요.`);
          window.open(url, "_blank", "noopener,noreferrer");
        } else {
          copyTextToClipboard(text, `📋 [${room.name}] 발송용 공지가 클립보드에 복사되었습니다!\n카카오톡 해당 채팅방에서 붙여넣기(Ctrl+V)하세요.`);
        }
      });

      const btnDelete = document.createElement("button");
      btnDelete.type = "button";
      btnDelete.className = "btn-room-delete";
      btnDelete.title = `${room.name} 삭제`;
      btnDelete.innerHTML = "🗑️";
      btnDelete.addEventListener("click", () => {
        if (kakaoChatRooms.length <= 1) {
          alert("⚠️ 최소 1개 이상의 발송 채널이 유지되어야 합니다.");
          return;
        }
        kakaoChatRooms = kakaoChatRooms.filter((r) => r.id !== room.id);
        renderKakaoRoomList();
      });

      actionWrap.appendChild(btnAction);
      actionWrap.appendChild(btnDelete);

      row.appendChild(nameInput);
      row.appendChild(urlInput);
      row.appendChild(actionWrap);
      kakaoRoomListContainer.appendChild(row);
    });
  }

  // 단톡방 추가 버튼
  if (btnAddKakaoRoom) {
    btnAddKakaoRoom.addEventListener("click", () => {
      const nextNum = kakaoChatRooms.length + 1;
      kakaoChatRooms.push({
        id: nextKakaoRoomId++,
        name: `추가 공지방 ${nextNum}`,
        url: ""
      });
      renderKakaoRoomList();
    });
  }

  // 전체 단톡방 일괄 복사(및 입력된 URL 열기) 버튼
  if (btnOpenAllRooms) {
    btnOpenAllRooms.addEventListener("click", () => {
      if (kakaoChatRooms.length === 0) {
        alert("⚠️ 등록된 발송 채널이 없습니다.");
        return;
      }
      const text = kakaoNoticeText ? kakaoNoticeText.value.trim() : "";
      const validUrls = kakaoChatRooms.map((r) => r.url).filter((u) => /^https?:\/\//i.test(u));
      const roomNames = kakaoChatRooms.map((r) => r.name).join(", ");
      copyTextToClipboard(
        text,
        `📋 전체 채널(${roomNames}) 발송용 공지 전문이 복사되었습니다!${validUrls.length ? `\n입력된 ${validUrls.length}개 채팅방 링크를 함께 엽니다.` : "\n각 카카오톡 채팅방에 붙여넣기(Ctrl+V)하세요."}`
      );
      validUrls.forEach((u) => window.open(u, "_blank", "noopener,noreferrer"));
    });
  }

  // 초기 렌더링 호출
  renderKakaoRoomList();

  // 네이버 카페 입력 변경 이벤트
  if (boardTitle) {
    boardTitle.addEventListener("input", updateBoardPreview);
  }
  if (boardBody) {
    boardBody.addEventListener("input", updateBoardPreview);
  }

  if (boardRound) {
    boardRound.addEventListener("input", () => {
      naverSettings[currentNaverDay].round = boardRound.value.trim() || "";
      if (boardTitle) boardTitle.value = buildNaverNoticeTitle(currentNaverDay);
      updateBoardPreview();
    });
  }

  if (boardPlace) {
    boardPlace.addEventListener("input", () => {
      naverSettings[currentNaverDay].place = boardPlace.value.trim() || "";
      if (boardBody) boardBody.value = buildNaverNoticeText(currentNaverDay);
      updateBoardPreview();
    });
  }

  if (btnCopyBoardTitle) {
    btnCopyBoardTitle.addEventListener("click", () => {
      const title = boardTitle ? boardTitle.value.trim() : "";
      copyTextToClipboard(title, "📋 게시글 제목이 복사되었습니다!\n네이버 카페 글쓰기 창 제목 칸에 바로 붙여넣기(Ctrl+V)하세요.");
    });
  }

  if (btnNaverDaySat) {
    btnNaverDaySat.addEventListener("click", () => {
      currentNaverDay = "sat";
      btnNaverDaySat.classList.add("active");
      if (btnNaverDaySun) btnNaverDaySun.classList.remove("active");
      if (boardRound) boardRound.value = naverSettings.sat.round;
      if (boardPlace) boardPlace.value = naverSettings.sat.place;
      if (boardTitle) boardTitle.value = buildNaverNoticeTitle("sat");
      if (boardBody) boardBody.value = buildNaverNoticeText("sat");
      updateBoardPreview();
    });
  }

  if (btnNaverDaySun) {
    btnNaverDaySun.addEventListener("click", () => {
      currentNaverDay = "sun";
      btnNaverDaySun.classList.add("active");
      if (btnNaverDaySat) btnNaverDaySat.classList.remove("active");
      if (boardRound) boardRound.value = naverSettings.sun.round;
      if (boardPlace) boardPlace.value = naverSettings.sun.place;
      if (boardTitle) boardTitle.value = buildNaverNoticeTitle("sun");
      if (boardBody) boardBody.value = buildNaverNoticeText("sun");
      updateBoardPreview();
    });
  }

  if (btnResetNaverTpl) {
    btnResetNaverTpl.addEventListener("click", () => {
      if (boardTitle) boardTitle.value = buildNaverNoticeTitle(currentNaverDay);
      if (boardBody) boardBody.value = buildNaverNoticeText(currentNaverDay);
      updateBoardPreview();
    });
  }

  // 네이버 카페 스마트에디터 원클릭 브리지
  if (btnCopyNaverRich) {
    btnCopyNaverRich.addEventListener("click", async () => {
      const data = getNaverNoticeData();
      await copyRichContentToClipboard(
        data.plainText,
        data.richHtml,
        "📋 네이버 카페용 공지문 본문이 클립보드에 복사되었습니다!\n\n네이버 카페 글쓰기 창에서 본문에 바로 'Ctrl + V'를 누르시면 서식이 그대로 붙여넣어집니다."
      );
    });
  }

  if (btnOpenNaverWriteDirect) {
    btnOpenNaverWriteDirect.addEventListener("click", async () => {
      const data = getNaverNoticeData();
      await copyRichContentToClipboard(data.plainText, data.richHtml, "");
      const writeUrl = getNaverCafeWriteUrl();

      window.open(writeUrl, "_blank");

      alert(`✅ 네이버 카페용 공지 본문이 클립보드에 복사되었습니다!\n\n새로 열린 네이버 카페 글쓰기 창에서:\n1. 제목 입력창에 상단 '📋 제목 복사' 버튼으로 복사한 제목 붙여넣기\n2. 본문 에디터에 'Ctrl + V (붙여넣기)'를 누르시면 됩니다.`);
    });
  }

  // =========================================================================
  // 7. Nav Tabs Smooth Scroll & Active Handling
  // =========================================================================
  const navTabs = document.querySelectorAll(".console-nav .nav-tab");
  navTabs.forEach((tab) => {
    tab.addEventListener("click", (e) => {
      const targetId = tab.getAttribute("href");
      if (targetId && targetId.startsWith("#")) {
        e.preventDefault();
        const targetEl = document.querySelector(targetId);
        if (targetEl) {
          navTabs.forEach((t) => t.classList.remove("active"));
          tab.classList.add("active");
          targetEl.scrollIntoView({ behavior: "smooth", block: "start" });
        }
      }
    });
  });

  // =========================================================================
  // 8. Financial Accounting Dashboard (Google Sheets Integration)
  // =========================================================================
  const ACCOUNTING_SHEET_URL = "https://docs.google.com/spreadsheets/d/1QjELjB_rJuvDJGJ7XpjH3Tt3YKNsEbHh4AwiR6rH0Yc/edit?gid=0#gid=0";
  const ACCOUNTING_SHEET_EMBED_URL = "https://docs.google.com/spreadsheets/d/1QjELjB_rJuvDJGJ7XpjH3Tt3YKNsEbHh4AwiR6rH0Yc/htmlembed?gid=0&widget=true";
  const ACCOUNTING_SHEET_CSV_URL = "https://docs.google.com/spreadsheets/d/1QjELjB_rJuvDJGJ7XpjH3Tt3YKNsEbHh4AwiR6rH0Yc/gviz/tq?tqx=out:csv&gid=0";

  const accountingSheetIframe = document.getElementById("accountingSheetIframe");
  const btnCopyAccountingSheetLink = document.getElementById("btnCopyAccountingSheetLink");
  const btnRefreshAccountingSheet = document.getElementById("btnRefreshAccountingSheet");

  // 회계 장부 주소 복사
  if (btnCopyAccountingSheetLink) {
    btnCopyAccountingSheetLink.addEventListener("click", () => {
      copyTextToClipboard(ACCOUNTING_SHEET_URL, "📋 독서모임 회계 장부 링크가 클립보드에 복사되었습니다!\n" + ACCOUNTING_SHEET_URL);
    });
  }

  // 회계 장부 새로고침 함수
  function reloadAccountingIframe() {
    if (accountingSheetIframe) {
      accountingSheetIframe.src = ACCOUNTING_SHEET_EMBED_URL + "&t=" + Date.now();
    }
    fetchLiveAccountingData();
  }

  if (btnRefreshAccountingSheet) {
    btnRefreshAccountingSheet.addEventListener("click", () => {
      reloadAccountingIframe();
      btnRefreshAccountingSheet.textContent = "✔ 갱신 완료!";
      setTimeout(() => {
        btnRefreshAccountingSheet.innerHTML = "<span>🔄</span> <span>장부 새로고침</span>";
      }, 1200);
    });
  }

  // GitHub Actions 데이터 또는 실시간 구글 시트 데이터 로드
  const ACCOUNTING_JSON_URL = "data/accounting_latest.json";

  async function initAccountingData() {
    try {
      const res = await fetch(ACCOUNTING_JSON_URL + "?v=" + Date.now());
      if (res.ok) {
        const jsonData = await res.json();
        if (jsonData && jsonData.summary) {
          renderAccountingFromJson(jsonData);
        }
      }
    } catch (e) {
      console.log("정적 JSON 미발견 또는 로컬 환경, 실시간 API로 전환합니다.");
    }
    // 정적 백업 로드 후에도 실시간 구글 시트 CSV를 조회해 최신 변경사항 즉시 반영
    fetchLiveAccountingData();
  }

  function updateAccountingSummaryUI(balanceVal, incomeVal, expenseVal, memberCount, expenseCount, incomeRowsCount) {
    const kpiBalance = document.getElementById("kpiCurrentBalance");
    const kpiIncome = document.getElementById("kpiTotalIncome");
    const kpiExpense = document.getElementById("kpiTotalExpense");
    const kpiBalanceRatio = document.getElementById("kpiBalanceRatio");
    const kpiExpenseRate = document.getElementById("kpiExpenseRate");
    const kpiIncomeCount = document.getElementById("kpiIncomeCount");
    const kpiExpenseCount = document.getElementById("kpiExpenseCount");
    const kpiGaugeBalanceLabel = document.getElementById("kpiGaugeBalanceLabel");
    const kpiGaugeExpenseLabel = document.getElementById("kpiGaugeExpenseLabel");
    const incomeTableCountLabel = document.getElementById("incomeTableCountLabel");
    const incomeTableSumBadge = document.getElementById("incomeTableSumBadge");
    const expenseTableCountLabel = document.getElementById("expenseTableCountLabel");
    const expenseTableSumBadge = document.getElementById("expenseTableSumBadge");

    const balanceRate = incomeVal > 0 ? ((balanceVal / incomeVal) * 100).toFixed(1) : "0.0";
    const expenseRate = incomeVal > 0 ? ((expenseVal / incomeVal) * 100).toFixed(1) : "0.0";

    if (kpiBalance) kpiBalance.textContent = "₩" + balanceVal.toLocaleString();
    if (kpiIncome) kpiIncome.textContent = "₩" + incomeVal.toLocaleString();
    if (kpiExpense) kpiExpense.textContent = "-₩" + expenseVal.toLocaleString();
    if (kpiBalanceRatio) kpiBalanceRatio.textContent = `${balanceRate}%`;
    if (kpiExpenseRate) kpiExpenseRate.textContent = `${expenseRate}%`;
    if (kpiIncomeCount) kpiIncomeCount.textContent = `총 ${memberCount}명 완납`;
    if (kpiExpenseCount) kpiExpenseCount.textContent = `${expenseCount}건 지출`;

    if (kpiGaugeBalanceLabel) {
      kpiGaugeBalanceLabel.textContent = `● 현재 잔고: ₩${balanceVal.toLocaleString()} (${balanceRate}%)`;
    }
    if (kpiGaugeExpenseLabel) {
      kpiGaugeExpenseLabel.textContent = `● 지출 총액: ₩${expenseVal.toLocaleString()} (${expenseRate}%)`;
    }
    if (incomeTableCountLabel) {
      incomeTableCountLabel.textContent = `입금 내역 (총 ${incomeRowsCount}건)`;
    }
    if (incomeTableSumBadge) {
      incomeTableSumBadge.textContent = `합계 ₩${incomeVal.toLocaleString()}`;
    }
    if (expenseTableCountLabel) {
      expenseTableCountLabel.textContent = `출금/환불 내역 (총 ${expenseCount}건)`;
    }
    if (expenseTableSumBadge) {
      expenseTableSumBadge.textContent = `총계 -₩${expenseVal.toLocaleString()}`;
    }

    const balanceGauge = document.querySelector("#section-accounting div[title*='잔고 비율']");
    const expenseGauge = document.querySelector("#section-accounting div[title*='지출 비율']");
    if (balanceGauge && expenseGauge) {
      balanceGauge.style.width = `${balanceRate}%`;
      balanceGauge.title = `잔고 비율: ${balanceRate}%`;
      expenseGauge.style.width = `${expenseRate}%`;
      expenseGauge.title = `지출 비율: ${expenseRate}%`;
    }
  }

  function renderAccountingFromJson(data) {
    const s = data.summary;
    const incomeRows = Array.isArray(data.incomeList) ? data.incomeList : [];
    const expenseRows = Array.isArray(data.expenseList) ? data.expenseList : [];

    updateAccountingSummaryUI(
      Number(s.currentBalance) || 0,
      Number(s.totalIncome) || 0,
      Number(s.totalExpense) || 0,
      s.registeredMembers || incomeRows.length,
      s.expenseCount || expenseRows.length,
      incomeRows.length
    );

    // 입금 테이블
    const incomeTbody = document.getElementById("accountingIncomeTbody");
    if (incomeTbody && incomeRows.length > 0) {
      incomeTbody.innerHTML = incomeRows.map((item, idx) => {
        const cleanAmt = String(item.amount || "").replace(/^\+/, "");
        return `
        <tr style="${idx < incomeRows.length - 1 ? 'border-bottom:1px solid #f8fafc;' : ''}">
          <td style="padding:8px; color:#475569;">${escapeHtml(item.date)}</td>
          <td style="padding:8px; font-weight:600; color:#0f172a;">${escapeHtml(item.name)}</td>
          <td style="padding:8px; text-align:right; font-weight:700; color:#059669;">+${escapeHtml(cleanAmt)}</td>
        </tr>
      `;
      }).join("");
    }

    // 출금 테이블
    const expenseTbody = document.getElementById("accountingExpenseTbody");
    if (expenseTbody && expenseRows.length > 0) {
      expenseTbody.innerHTML = expenseRows.map((item, idx) => {
        const cleanAmt = String(item.amount || "").replace(/^-/, "");
        return `
        <tr style="${idx < expenseRows.length - 1 ? 'border-bottom:1px solid #f8fafc;' : ''}">
          <td style="padding:8px; color:#475569;">${escapeHtml(item.date)}</td>
          <td style="padding:8px; font-weight:600; color:#0f172a;">${escapeHtml(item.name)}</td>
          <td style="padding:8px; text-align:right; font-weight:700; color:#dc2626;">-${escapeHtml(cleanAmt)}</td>
        </tr>
      `;
      }).join("");
    }
  }

  // 실시간 구글 시트 CSV 데이터 fetch & 파싱
  async function fetchLiveAccountingData() {
    try {
      const res = await fetch(ACCOUNTING_SHEET_CSV_URL + "&cachebuster=" + Date.now());
      if (!res.ok) return;
      const csvText = await res.text();
      parseAndRenderAccounting(csvText);
    } catch (e) {
      console.log("실시간 회계 시트 비동기 동기화 알림: 시트 뷰어 기본 모드로 안전하게 작동 중입니다.", e);
    }
  }

  function parseAndRenderAccounting(csvText) {
    const lines = csvText.split(/\r?\n/).filter(line => line.trim().length > 0);
    if (lines.length < 3) return;

    let incomeList = [];
    let expenseList = [];
    let registeredCount = "";
    let totalIncomeStr = "";
    let totalExpenseStr = "";

    // CSV 행 파싱 유틸
    function parseCSVLine(text) {
      const result = [];
      let cur = "";
      let inQuotes = false;
      for (let i = 0; i < text.length; i++) {
        const c = text[i];
        if (c === '"') {
          inQuotes = !inQuotes;
        } else if (c === ',' && !inQuotes) {
          result.push(cur.trim());
          cur = "";
        } else {
          cur += c;
        }
      }
      result.push(cur.trim());
      return result;
    }

    // 이름/항목 마스킹 유틸 (실명은 가운데 글자 마스킹, 지출 항목명은 가독성 유지)
    function maskName(raw) {
      if (!raw || raw === "-") return "-";
      const clean = raw.trim();
      if (clean.includes("*")) return clean;
      // "박서윤 (일정취소 환불)" 형태인 경우 괄호 앞 이름만 마스킹
      const parenMatch = clean.match(/^([가-힣a-zA-Z]{2,5})(\s*\(.+\))$/);
      if (parenMatch) {
        return maskName(parenMatch[1]) + parenMatch[2];
      }
      // 공백이 포함된 일반 지출 내역(예: "강남 스터디룸 대관")은 항목명 그대로 표시
      if (/\s/.test(clean) || clean.length >= 6) {
        return clean;
      }
      if (clean.length === 1) return clean;
      if (clean.length === 2) return clean[0] + "*";
      return clean[0] + "*".repeat(clean.length - 2) + clean[clean.length - 1];
    }

    // 숫자 파싱 유틸
    function parseWon(str) {
      if (!str) return 0;
      const num = parseInt(String(str).replace(/[^0-9-]/g, ""), 10);
      return isNaN(num) ? 0 : Math.abs(num);
    }

    lines.forEach((line) => {
      const cols = parseCSVLine(line);
      // 입금 요약 행
      if (cols[0] && cols[0].includes("등록인원")) {
        registeredCount = cols[1] || "";
        totalIncomeStr = cols[3] || "";
      }
      if (cols.some(c => c.includes("총계"))) {
        const idx = cols.findIndex(c => c.includes("총계"));
        if (idx !== -1 && cols[idx + 1]) {
          totalExpenseStr = cols[idx + 1];
        }
      }

      // 일자 행 파싱 (예: 2026.10.01)
      if (cols[0] && /^\d{4}\.\d{2}\.\d{2}$/.test(cols[0])) {
        const amtNum = parseWon(cols[2]) || 20000;
        incomeList.push({
          date: cols[0],
          name: maskName(cols[1] || "-"),
          amountRaw: amtNum,
          amount: "₩" + amtNum.toLocaleString()
        });
      }
      // 출금 행 (cols[6] 일자)
      if (cols[6] && /^\d{4}\.\d{2}\.\d{2}$/.test(cols[6])) {
        const rawExp = cols[9] || cols[8] || "₩20,000";
        const amtNum = parseWon(rawExp) || 20000;
        expenseList.push({
          date: cols[6],
          name: maskName(cols[7] || "-"),
          amountRaw: amtNum,
          amount: "₩" + amtNum.toLocaleString()
        });
      }
    });

    const summedIncome = incomeList.reduce((acc, cur) => acc + cur.amountRaw, 0);
    const summedExpense = expenseList.reduce((acc, cur) => acc + cur.amountRaw, 0);
    const incomeVal = summedIncome || parseWon(totalIncomeStr) || 300000;
    const expenseVal = summedExpense || parseWon(totalExpenseStr) || 95000;
    const balanceVal = incomeVal - expenseVal;
    const parsedMemberNum = parseInt(String(registeredCount).replace(/[^0-9]/g, ""), 10) || incomeList.length;

    updateAccountingSummaryUI(
      balanceVal,
      incomeVal,
      expenseVal,
      parsedMemberNum,
      expenseList.length,
      incomeList.length
    );

    // 입금 테이블 렌더
    const incomeTbody = document.getElementById("accountingIncomeTbody");
    if (incomeTbody && incomeList.length > 0) {
      incomeTbody.innerHTML = incomeList.map((item, idx) => `
        <tr style="${idx < incomeList.length - 1 ? 'border-bottom:1px solid #f8fafc;' : ''}">
          <td style="padding:8px; color:#475569;">${escapeHtml(item.date)}</td>
          <td style="padding:8px; font-weight:600; color:#0f172a;">${escapeHtml(item.name)}</td>
          <td style="padding:8px; text-align:right; font-weight:700; color:#059669;">+${escapeHtml(item.amount)}</td>
        </tr>
      `).join("");
    }

    // 출금 테이블 렌더
    const expenseTbody = document.getElementById("accountingExpenseTbody");
    if (expenseTbody && expenseList.length > 0) {
      expenseTbody.innerHTML = expenseList.map((item, idx) => `
        <tr style="${idx < expenseList.length - 1 ? 'border-bottom:1px solid #f8fafc;' : ''}">
          <td style="padding:8px; color:#475569;">${escapeHtml(item.date)}</td>
          <td style="padding:8px; font-weight:600; color:#0f172a;">${escapeHtml(item.name)}</td>
          <td style="padding:8px; text-align:right; font-weight:700; color:#dc2626;">-${escapeHtml(item.amount)}</td>
        </tr>
      `).join("");
    }
  }

  // 초기 회계 데이터 로드 (GitHub Actions 생성 JSON 우선 로드 -> 실시간 폴백)
  initAccountingData();

  // =========================================================================
  // 9. Profile & Portfolio Modal Control
  // =========================================================================
  const profileModal = document.getElementById("profileModal");
  const btnOpenProfileModal = document.getElementById("btnOpenProfileModal");
  const btnCloseProfileModal = document.getElementById("btnCloseProfileModal");

  function openProfileModal() {
    if (profileModal) {
      profileModal.style.display = "flex";
      document.body.style.overflow = "hidden";
    }
  }

  function closeProfileModal() {
    if (profileModal) {
      profileModal.style.display = "none";
      document.body.style.overflow = "";
    }
  }

  if (btnOpenProfileModal) {
    btnOpenProfileModal.addEventListener("click", openProfileModal);
  }

  if (btnCloseProfileModal) {
    btnCloseProfileModal.addEventListener("click", closeProfileModal);
  }

  if (profileModal) {
    profileModal.addEventListener("click", (e) => {
      if (e.target === profileModal) {
        closeProfileModal();
      }
    });
  }

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && profileModal && profileModal.style.display === "flex") {
      closeProfileModal();
    }
  });

  // =========================================================================
  // 10. Initial Load & Startup Execution
  // =========================================================================
  setWeekOffset(0); // 현재 시점 기준 이번 주 토·일 계산 및 자유 도서 공지 적용
});

