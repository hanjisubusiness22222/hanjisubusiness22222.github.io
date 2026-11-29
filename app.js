/**
 * BookLink Admin Console - Operational Management Engine
 * Target: 독서모임 관리자 / Core Value: 투명한 소통 및 고도화 자동화
 */

document.addEventListener("DOMContentLoaded", () => {
  // =========================================================================
  // 1. Official Google Spreadsheet Ledger-Driven Member Roster (장부 단일 원본 연동)
  // =========================================================================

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

  // 회계 장부(입금 내역 + 환불/탈퇴 출금 내역)로부터 등록 회원 명단 자동 생성
  function syncMemberRosterFromLedger(incomeRows, expenseRows) {
    const withdrawnNames = new Set();
    (expenseRows || []).forEach((exp) => {
      const raw = String(exp.name || "").trim();
      if (!raw) return;
      const baseName = raw.split("(")[0].trim();
      if (baseName) withdrawnNames.add(baseName);
    });

    allMembers = (incomeRows || []).map((item, idx) => {
      const maskedName = String(item.name || "-").trim();
      const isWithdrawn = withdrawnNames.has(maskedName);
      const cleanFee = String(item.amount || "₩20,000").replace(/^\+/, "");
      return {
        id: `M-${String(idx + 1).padStart(3, "0")}`,
        name: maskedName,
        fee: cleanFee,
        status: isWithdrawn ? "탈퇴·환불" : "활동 회원",
        joinedAt: String(item.date || "-")
      };
    });

    renderMemberRoster();
  }

  function renderMemberRoster() {
    if (!memberRosterTbody) return;
    const keyword = (memberSearchInput ? memberSearchInput.value : "").trim().toLowerCase();
    const divFilter = memberDivisionFilter ? memberDivisionFilter.value : "all";

    const activeTotal = allMembers.filter((m) => m.status === "활동 회원").length;
    const withdrawnTotal = allMembers.length - activeTotal;
    if (memberTotalCount) memberTotalCount.textContent = String(allMembers.length);
    if (memberConfirmedCount) memberConfirmedCount.textContent = String(activeTotal);
    if (memberPendingCount) memberPendingCount.textContent = String(withdrawnTotal);

    const filtered = allMembers.filter((m) => {
      const matchDiv =
        divFilter === "all" ||
        (divFilter === "active" && m.status === "활동 회원") ||
        (divFilter === "withdrawn" && m.status === "탈퇴·환불");
      const matchKw =
        !keyword ||
        m.name.toLowerCase().includes(keyword) ||
        m.status.toLowerCase().includes(keyword) ||
        m.joinedAt.toLowerCase().includes(keyword) ||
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
      const badgeStyle = m.status === "활동 회원"
        ? "background:#dcfce7; color:#166534; border:1px solid #bbf7d0;"
        : "background:#fef3c7; color:#92400e; border:1px solid #fde68a;";
      return `
        <tr style="border-bottom:1px solid #f1f5f9;">
          <td style="padding:11px 16px; color:#64748b; font-family:monospace; font-size:0.8rem;">${escapeHtml(m.id)}</td>
          <td style="padding:11px 12px; font-weight:700; color:#0f172a;">${escapeHtml(m.name)}</td>
          <td style="padding:11px 12px; color:#059669; font-weight:700;">${escapeHtml(m.fee)}</td>
          <td style="padding:11px 12px;">
            <span style="${badgeStyle} font-size:0.74rem; font-weight:700; padding:3px 8px; border-radius:999px; white-space:nowrap;">${escapeHtml(m.status)}</span>
          </td>
          <td style="padding:11px 16px; text-align:right; color:#64748b; font-size:0.8rem;">${escapeHtml(m.joinedAt)}</td>
        </tr>
      `;
    }).join("");

    if (memberMobileCards) {
      memberMobileCards.innerHTML = filtered.map((m) => {
        const badgeStyle = m.status === "활동 회원"
          ? "background:#dcfce7; color:#166534; border:1px solid #bbf7d0;"
          : "background:#fef3c7; color:#92400e; border:1px solid #fde68a;";
        return `
          <div class="member-mobile-card">
            <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:6px;">
              <div>
                <strong style="font-size:0.92rem; color:#0f172a;">${escapeHtml(m.name)}</strong>
                <span style="font-size:0.75rem; color:#64748b; margin-left:6px;">${escapeHtml(m.id)}</span>
              </div>
              <span style="${badgeStyle} font-size:0.72rem; font-weight:700; padding:2px 8px; border-radius:999px;">${escapeHtml(m.status)}</span>
            </div>
            <div style="font-size:0.8rem; color:#334155; display:flex; justify-content:space-between; gap:8px; flex-wrap:wrap;">
              <span>💳 납부 회비 ${escapeHtml(m.fee)}</span>
              <span style="color:#94a3b8; font-size:0.75rem;">${escapeHtml(m.joinedAt)}</span>
            </div>
          </div>
        `;
      }).join("");
    }
  }

  if (memberSearchInput) {
    memberSearchInput.addEventListener("input", renderMemberRoster);
  }
  if (memberDivisionFilter) {
    memberDivisionFilter.addEventListener("change", renderMemberRoster);
  }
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
    const applyUrl = (kakaoApplyUrl && kakaoApplyUrl.value.trim()) || "https://hanjisubusiness22222.github.io/#section-sheet";
    const contactUrl = (kakaoContactUrl && kakaoContactUrl.value.trim()) || "https://hanjisubusiness22222.github.io/#section-accounting";

    return `[${dateStr}] 주말 정기 독서모임 안내
 
① 가입한 플랫폼에서 <참석> 표시 
 
② 등록 회원 명단 확인
${applyUrl}
미등록 시 참석이 제한될 수 있습니다.

* 실시간 회비 장부 투명 공개
${contactUrl}

💫 각자 읽고 싶은 자유 도서 1권을 지참해 참석해 주세요 💫`;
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

    const firstLine = text.split("\n")[0] || "[10/03, 04] 주말 정기 독서모임 안내";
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
    const applyUrl = (kakaoApplyUrl && kakaoApplyUrl.value.trim()) || "https://hanjisubusiness22222.github.io/#section-sheet";
    const contactUrl = (kakaoContactUrl && kakaoContactUrl.value.trim()) || "https://hanjisubusiness22222.github.io/#section-accounting";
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
    const applyUrl = (kakaoApplyUrl && kakaoApplyUrl.value.trim()) || "https://hanjisubusiness22222.github.io/#section-sheet";
    const contactUrl = (kakaoContactUrl && kakaoContactUrl.value.trim()) || "https://hanjisubusiness22222.github.io/#section-accounting";

    return `${dayName} 독서모임


일시 : ${dayName} 오후 2:00~4:30
준비 : 책소개, 자기소개
장소 : ${place}


${cfg.locationName} 독서모임은 자유책으로 진행합니다.
자유책은 각자 선택한 책을 "미리" 읽어온 뒤,
모임에서 그 책을 소개하는 방식입니다.


등록 회원 명단 확인 :
${applyUrl}

참석 안내 : 모임 시작 10분 전까지 도착 부탁드립니다 :)

* 실시간 회비 장부 확인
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

  // 회계 장부 & 회원 명단 통합 새로고침 함수
  async function reloadAccountingIframe(showAlert = false) {
    if (accountingSheetIframe) {
      accountingSheetIframe.src = ACCOUNTING_SHEET_EMBED_URL + "&t=" + Date.now();
    }
    await fetchLiveAccountingData();
    if (memberSyncMeta) {
      const now = new Date();
      const hh = String(now.getHours()).padStart(2, "0");
      const mm = String(now.getMinutes()).padStart(2, "0");
      memberSyncMeta.textContent = `회계 장부 시트 동기화 완료 (최근 갱신 ${hh}:${mm} · 총 ${allMembers.length}명)`;
    }
    if (showAlert) {
      alert(`✔ 회계 장부 및 등록 회원 명단(${allMembers.length}명)이 구글 시트와 동기화되었습니다!`);
    }
  }

  if (btnRefreshAccountingSheet) {
    btnRefreshAccountingSheet.addEventListener("click", async () => {
      await reloadAccountingIframe(false);
      btnRefreshAccountingSheet.textContent = "✔ 갱신 완료!";
      setTimeout(() => {
        btnRefreshAccountingSheet.innerHTML = "<span>🔄</span> <span>장부 새로고침</span>";
      }, 1200);
    });
  }

  if (btnRefreshSheetIframe) {
    btnRefreshSheetIframe.addEventListener("click", async () => {
      btnRefreshSheetIframe.textContent = "🔄 동기화 중...";
      await reloadAccountingIframe(false);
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
      await reloadAccountingIframe(true);
      btnSyncGoogleNow.classList.remove("syncing");
      if (textSpan) textSpan.textContent = "시트 동기화";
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

    // 장부 입금·환불 내역으로부터 STEP 3 회원 명단 동기화
    syncMemberRosterFromLedger(incomeRows, expenseRows);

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
        const divNote = (cols[3] && !cols[3].includes("₩")) ? cols[3].trim() : "주말 정기반";
        incomeList.push({
          date: cols[0],
          name: maskName(cols[1] || "-"),
          division: divNote || "주말 정기반",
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

    // 장부 입금·환불 내역으로부터 STEP 3 회원 명단 자동 생성
    syncMemberRosterFromLedger(incomeList, expenseList);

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
  // 10. STEP 5: AI Book Cover Organizer (Open HASA Vision Proxy via Vercel)
  // =========================================================================
  const BOOK_OCR_API_URL = "https://mv-pproject.vercel.app/api/book-ocr";
  const BOOK_STORAGE_KEY = "booklink_extracted_books_v1";

  const bookUploadZone = document.getElementById("bookUploadZone");
  const bookPhotoInput = document.getElementById("bookPhotoInput");
  const bookUploadPrompt = document.getElementById("bookUploadPrompt");
  const bookPreviewWrap = document.getElementById("bookPreviewWrap");
  const bookPreviewImg = document.getElementById("bookPreviewImg");
  const bookPreviewMeta = document.getElementById("bookPreviewMeta");
  const btnResetBookPhoto = document.getElementById("btnResetBookPhoto");
  const btnExtractBooks = document.getElementById("btnExtractBooks");
  const bookOcrStatus = document.getElementById("bookOcrStatus");
  const bookCountBadge = document.getElementById("bookCountBadge");
  const bookItemsContainer = document.getElementById("bookItemsContainer");
  const bookEmptyGuide = document.getElementById("bookEmptyGuide");
  const bookFormatSelect = document.getElementById("bookFormatSelect");
  const bookFormattedOutput = document.getElementById("bookFormattedOutput");
  const btnAddManualBook = document.getElementById("btnAddManualBook");
  const btnClearBookList = document.getElementById("btnClearBookList");
  const btnCopyBookList = document.getElementById("btnCopyBookList");

  let currentCompressedImageUrl = "";
  let extractedBooks = [];
  let nextBookItemId = 1;

  try {
    const saved = sessionStorage.getItem(BOOK_STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed)) {
        extractedBooks = parsed.map((b) => ({
          id: nextBookItemId++,
          author: String(b.author || "").trim(),
          title: String(b.title || "").trim()
        })).filter((b) => b.author || b.title);
      }
    }
  } catch {
    // ignore storage errors
  }

  function saveExtractedBooks() {
    try {
      sessionStorage.setItem(
        BOOK_STORAGE_KEY,
        JSON.stringify(extractedBooks.map((b) => ({ author: b.author, title: b.title })))
      );
    } catch {
      // ignore storage errors
    }
  }

  function setBookStatus(type, htmlMsg) {
    if (!bookOcrStatus) return;
    bookOcrStatus.className = "book-ocr-status" + (type ? " " + type : "");
    bookOcrStatus.innerHTML = htmlMsg;
  }

  function updateFormattedBookText() {
    if (!bookFormattedOutput) return;
    const fmt = bookFormatSelect ? bookFormatSelect.value : "plain";
    const valid = extractedBooks.filter((b) => b.author.trim() || b.title.trim());
    if (bookCountBadge) {
      bookCountBadge.textContent = `${valid.length}권`;
    }
    if (valid.length === 0) {
      bookFormattedOutput.value = "";
      return;
    }
    bookFormattedOutput.value = valid.map((b, idx) => {
      const author = b.author.trim() || "저자 미상";
      const title = b.title.trim() || "제목 미입력";
      const core = `${author} - ${title}`;
      if (fmt === "numbered") return `${idx + 1}. ${core}`;
      if (fmt === "bullet") return `• ${core}`;
      return core;
    }).join("\n");
  }

  function renderExtractedBookList() {
    if (!bookItemsContainer) return;
    Array.from(bookItemsContainer.querySelectorAll(".book-item-row")).forEach((el) => el.remove());

    if (extractedBooks.length === 0) {
      if (bookEmptyGuide) bookEmptyGuide.style.display = "block";
      updateFormattedBookText();
      return;
    }

    if (bookEmptyGuide) bookEmptyGuide.style.display = "none";

    extractedBooks.forEach((item, idx) => {
      const row = document.createElement("div");
      row.className = "book-item-row";

      const numBadge = document.createElement("span");
      numBadge.className = "book-item-num";
      numBadge.textContent = `${idx + 1}`;

      const authorInput = document.createElement("input");
      authorInput.type = "text";
      authorInput.className = "book-author-input";
      authorInput.placeholder = "저자명";
      authorInput.setAttribute("aria-label", `${idx + 1}번 도서 저자명`);
      authorInput.value = item.author;
      authorInput.addEventListener("input", () => {
        item.author = authorInput.value;
        saveExtractedBooks();
        updateFormattedBookText();
      });

      const dashSpan = document.createElement("span");
      dashSpan.style.cssText = "color:#94a3b8; font-weight:700;";
      dashSpan.textContent = "-";

      const titleInput = document.createElement("input");
      titleInput.type = "text";
      titleInput.className = "book-title-input";
      titleInput.placeholder = "책제목";
      titleInput.setAttribute("aria-label", `${idx + 1}번 도서 책제목`);
      titleInput.value = item.title;
      titleInput.addEventListener("input", () => {
        item.title = titleInput.value;
        saveExtractedBooks();
        updateFormattedBookText();
      });

      const delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.className = "btn-room-delete";
      delBtn.title = "이 도서 삭제";
      delBtn.innerHTML = "🗑️";
      delBtn.addEventListener("click", () => {
        extractedBooks = extractedBooks.filter((b) => b.id !== item.id);
        saveExtractedBooks();
        renderExtractedBookList();
      });

      row.appendChild(numBadge);
      row.appendChild(authorInput);
      row.appendChild(dashSpan);
      row.appendChild(titleInput);
      row.appendChild(delBtn);
      bookItemsContainer.appendChild(row);
    });

    updateFormattedBookText();
  }

  // 브라우저 <canvas> 기반 자동 리사이즈 및 JPEG 경량 압축 (최대 1280px)
  function compressBookImage(file) {
    return new Promise((resolve, reject) => {
      if (!file || !/^image\/(jpeg|jpg|png|webp)$/i.test(file.type)) {
        reject(new Error("지원되지 않는 파일 형식입니다. JPG, PNG, WEBP 사진만 올려주세요."));
        return;
      }
      const objectUrl = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        URL.revokeObjectURL(objectUrl);
        const maxSide = 1280;
        let { width, height } = img;
        if (width > maxSide || height > maxSide) {
          if (width >= height) {
            height = Math.round((height * maxSide) / width);
            width = maxSide;
          } else {
            width = Math.round((width * maxSide) / height);
            height = maxSide;
          }
        }
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);
        const dataUrl = canvas.toDataURL("image/jpeg", 0.78);
        resolve({ dataUrl, width, height });
      };
      img.onerror = () => {
        URL.revokeObjectURL(objectUrl);
        reject(new Error("이미지 파일을 읽을 수 없습니다. 다른 사진으로 시도해 주세요."));
      };
      img.src = objectUrl;
    });
  }

  async function handleBookFileSelect(file) {
    if (!file) return;
    try {
      setBookStatus("loading", "🔄 사진 용량을 최적화하고 있습니다...");
      const { dataUrl, width, height } = await compressBookImage(file);
      currentCompressedImageUrl = dataUrl;
      const kbSize = Math.round((dataUrl.length * 3) / 4 / 1024);

      if (bookPreviewImg) bookPreviewImg.src = dataUrl;
      if (bookUploadPrompt) bookUploadPrompt.style.display = "none";
      if (bookPreviewWrap) bookPreviewWrap.style.display = "flex";
      if (btnResetBookPhoto) btnResetBookPhoto.style.display = "inline-block";
      if (bookPreviewMeta) {
        bookPreviewMeta.textContent = `${file.name} (${width}×${height} · 압축 ${kbSize}KB)`;
      }
      if (btnExtractBooks) btnExtractBooks.disabled = false;
      setBookStatus("", "✔ 사진 준비 완료! 아래 <strong>[✨ AI로 저자 - 책제목 추출하기]</strong> 버튼을 눌러주세요.");
    } catch (err) {
      currentCompressedImageUrl = "";
      if (btnExtractBooks) btnExtractBooks.disabled = true;
      setBookStatus("error", `⚠️ ${escapeHtml(err.message || "사진 처리 중 오류가 발생했습니다.")}`);
    }
  }

  if (bookPhotoInput) {
    bookPhotoInput.addEventListener("change", (e) => {
      const file = e.target.files && e.target.files[0];
      if (file) handleBookFileSelect(file);
    });
  }

  if (bookUploadZone) {
    bookUploadZone.addEventListener("dragover", (e) => {
      e.preventDefault();
      bookUploadZone.classList.add("drag-over");
    });
    bookUploadZone.addEventListener("dragleave", () => {
      bookUploadZone.classList.remove("drag-over");
    });
    bookUploadZone.addEventListener("drop", (e) => {
      e.preventDefault();
      bookUploadZone.classList.remove("drag-over");
      const file = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
      if (file) handleBookFileSelect(file);
    });
  }

  if (btnResetBookPhoto) {
    btnResetBookPhoto.addEventListener("click", () => {
      currentCompressedImageUrl = "";
      if (bookPhotoInput) bookPhotoInput.value = "";
      if (bookPreviewImg) bookPreviewImg.src = "";
      if (bookPreviewWrap) bookPreviewWrap.style.display = "none";
      if (bookUploadPrompt) bookUploadPrompt.style.display = "flex";
      btnResetBookPhoto.style.display = "none";
      if (btnExtractBooks) btnExtractBooks.disabled = true;
      setBookStatus("", "💡 새로운 책 사진을 선택해 이어서 도서 목록을 추가할 수 있습니다.");
    });
  }

  if (btnExtractBooks) {
    btnExtractBooks.addEventListener("click", async () => {
      if (!currentCompressedImageUrl) return;
      btnExtractBooks.disabled = true;
      const origHtml = btnExtractBooks.innerHTML;
      btnExtractBooks.innerHTML = "<span>⏳</span> <span>책 표지 분석 중...</span>";
      setBookStatus("loading", "🔄 비전 AI가 사진 속 책의 <strong>저자 - 책제목</strong>을 읽고 있습니다... (약 3~8초 소요)");

      try {
        const res = await fetch(BOOK_OCR_API_URL, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ imageDataUrl: currentCompressedImageUrl })
        });
        const data = await res.json().catch(() => ({}));

        if (!res.ok || data.status !== "success") {
          throw new Error(data.message || `서버 응답 오류 (HTTP ${res.status})`);
        }

        const books = Array.isArray(data.books) ? data.books : [];
        if (books.length === 0) {
          setBookStatus(
            "warn",
            "ℹ️ 사진에서 책 제목을 찾지 못했습니다. 표지 글씨가 정면으로 잘 보이도록 다시 찍거나 우측 <code>[➕ 직접 추가]</code>로 입력해 주세요."
          );
        } else {
          let addedCount = 0;
          books.forEach((b) => {
            const author = String(b.author || "저자 미상").trim();
            const title = String(b.title || "").trim();
            if (!title) return;
            const isDup = extractedBooks.some(
              (ex) => ex.title.trim().toLowerCase() === title.toLowerCase()
            );
            if (!isDup) {
              extractedBooks.push({ id: nextBookItemId++, author, title });
              addedCount++;
            }
          });
          saveExtractedBooks();
          renderExtractedBookList();

          if (addedCount > 0) {
            setBookStatus(
              "success",
              `✅ <strong>${addedCount}권</strong>의 도서를 추출해 우측 목록에 추가했습니다! 다른 사진이 더 있으면 상단 <code>[다른 사진 선택]</code>으로 이어서 올리세요.`
            );
          } else {
            setBookStatus("warn", "ℹ️ 인식된 책이 이미 우측 목록에 포함되어 있어 중복 추가하지 않았습니다.");
          }
        }
      } catch (err) {
        setBookStatus(
          "error",
          `⚠️ 도서 인식에 실패했습니다: ${escapeHtml(err.message || "네트워크 오류")} — 잠시 후 다시 시도하거나 우측에서 직접 입력해 주세요.`
        );
      } finally {
        btnExtractBooks.disabled = !currentCompressedImageUrl;
        btnExtractBooks.innerHTML = origHtml;
      }
    });
  }

  if (bookFormatSelect) {
    bookFormatSelect.addEventListener("change", updateFormattedBookText);
  }

  if (btnAddManualBook) {
    btnAddManualBook.addEventListener("click", () => {
      extractedBooks.push({ id: nextBookItemId++, author: "", title: "" });
      saveExtractedBooks();
      renderExtractedBookList();
    });
  }

  if (btnClearBookList) {
    btnClearBookList.addEventListener("click", () => {
      if (extractedBooks.length === 0) return;
      extractedBooks = [];
      saveExtractedBooks();
      renderExtractedBookList();
      setBookStatus("", "🗑️ 정리된 도서 목록을 비웠습니다.");
    });
  }

  if (btnCopyBookList) {
    btnCopyBookList.addEventListener("click", () => {
      const text = bookFormattedOutput ? bookFormattedOutput.value.trim() : "";
      if (!text) {
        alert("⚠️ 복사할 도서 목록이 없습니다. 책 사진을 올려 추출하거나 도서를 먼저 추가해 주세요.");
        return;
      }
      copyTextToClipboard(
        text,
        `📋 총 ${extractedBooks.length}권의 [저자 - 책제목] 목록이 클립보드에 복사되었습니다!\n카카오톡이나 네이버 카페 모임 후기에 바로 붙여넣기(Ctrl+V)하세요.`
      );
    });
  }

  renderExtractedBookList();

  // =========================================================================
  // 11. Initial Load & Startup Execution
  // =========================================================================
  setWeekOffset(0); // 현재 시점 기준 이번 주 토·일 계산 및 자유 도서 공지 적용
});

