function fillDemoLogin(loginId, password) {
    const idField = document.querySelector('input[name="login_id"]');
    const pwdField = document.querySelector('input[name="password"]');
    if (idField && pwdField) {
        idField.value = loginId;
        pwdField.value = password;
    }
}

function filterTable(inputEl, tableId) {
    const query = (inputEl?.value || "").toLowerCase().trim();
    const table = document.getElementById(tableId);
    if (!table) return;
    const rows = table.querySelectorAll("tbody tr");
    rows.forEach((row) => {
        row.style.display = row.innerText.toLowerCase().includes(query) ? "" : "none";
    });
}

function toggleQFields() {
    const qType = document.getElementById("qTypeSelect")?.value;
    const mcqBox = document.getElementById("mcqBox");
    const qaBox = document.getElementById("qaBox");
    if (!mcqBox || !qaBox) return;
    if (qType === "QA") {
        mcqBox.classList.add("d-none");
        qaBox.classList.remove("d-none");
    } else {
        qaBox.classList.add("d-none");
        mcqBox.classList.remove("d-none");
    }
}

function autoSaveExamAjax() {
    const form = document.getElementById("examForm");
    if (!form) return;
    const statusEl = document.getElementById("autoSaveStatus");
    const formData = new FormData(form);
    formData.set("submit_mode", "save");

    fetch(window.location.href, {
        method: "POST",
        headers: { "X-Requested-With": "XMLHttpRequest" },
        body: formData,
    })
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
            if (data && statusEl && data.saved_at) {
                statusEl.textContent = `Saved at ${data.saved_at}`;
            }
        })
        .catch(() => {});
}

let _examTimerInterval = null;
let _examAutoSaveInterval = null;

function clearExamTimers() {
    if (_examTimerInterval) {
        clearInterval(_examTimerInterval);
        _examTimerInterval = null;
    }
    if (_examAutoSaveInterval) {
        clearInterval(_examAutoSaveInterval);
        _examAutoSaveInterval = null;
    }
}

function startExamTimer(secondsRemaining) {
    const badge = document.getElementById("timerBadge");
    const form = document.getElementById("examForm");
    const modeInput = document.getElementById("submitMode");
    if (!badge || !form) return;

    clearExamTimers();
    let remaining = Math.max(0, parseInt(secondsRemaining, 10) || 0);

    function renderTimer() {
        const mins = Math.floor(remaining / 60);
        const secs = remaining % 60;
        badge.textContent = `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
        if (remaining <= 0) {
            clearExamTimers();
            if (modeInput) modeInput.value = "final";
            form.submit();
            return;
        }
        remaining -= 1;
    }

    renderTimer();
    if (remaining > 0) {
        _examTimerInterval = setInterval(renderTimer, 1000);
        _examAutoSaveInterval = setInterval(autoSaveExamAjax, 20000);
    }
}

function _setActiveMenuLink(event, sectionId) {
    document.querySelectorAll(".report-menu a").forEach((link) => {
        link.classList.remove("fw-bold", "text-orange");
    });

    if (event && event.currentTarget) {
        event.currentTarget.classList.add("fw-bold", "text-orange");
        return;
    }

    if (sectionId) {
        const matchingLink = document.querySelector(`.report-menu a[href$="#${sectionId}"]`);
        if (matchingLink) {
            matchingLink.classList.add("fw-bold", "text-orange");
        }
    }
}

function _switchPanelSection(selector, sectionId, event) {
    const sections = document.querySelectorAll(selector);
    if (!sections.length) return;

    const target = document.getElementById(sectionId);
    if (!target) return;

    if (event) {
        event.preventDefault();
    }

    sections.forEach((sec) => sec.classList.add("d-none"));
    target.classList.remove("d-none");
    _setActiveMenuLink(event, sectionId);
}

function _showAllPanelSections(selector, event) {
    const sections = document.querySelectorAll(selector);
    if (!sections.length) return;

    if (event) {
        event.preventDefault();
    }

    sections.forEach((sec) => sec.classList.remove("d-none"));
    _setActiveMenuLink(event, null);
}

function _revealPrincipalPanel() {
    document.getElementById("admin-school-showcase")?.classList.add("d-none");
    document.getElementById("principal-panel-content")?.classList.remove("d-none");
}

function showSchoolShowcase(event) {
    if (event) {
        event.preventDefault();
    }
    document.getElementById("principal-panel-content")?.classList.add("d-none");
    document.getElementById("admin-school-showcase")?.classList.remove("d-none");
    _setActiveMenuLink(null, null);
}

function showAdminSection(sectionId, event) {
    _switchPanelSection(".admin-section", sectionId, event);
}

function showAllAdminSections(event) {
    _showAllPanelSections(".admin-section", event);
}

function showPrincipalSection(sectionId, event) {
    _revealPrincipalPanel();
    _switchPanelSection(".principal-section", sectionId, event);
}

function showAllPrincipalSections(event) {
    _revealPrincipalPanel();
    _showAllPanelSections(".principal-section", event);
}

function addQuickLinkRow() {
    const container = document.getElementById("quickLinksList");
    if (!container) return;

    const row = document.createElement("div");
    row.className = "row g-2 mb-2 align-items-center quick-link-row";

    const labelCol = document.createElement("div");
    labelCol.className = "col-md-3";
    const labelInput = document.createElement("input");
    labelInput.type = "text";
    labelInput.name = "ql_label[]";
    labelInput.className = "form-control form-control-sm";
    labelInput.placeholder = "Button Label";
    labelInput.required = true;
    labelCol.appendChild(labelInput);

    const urlCol = document.createElement("div");
    urlCol.className = "col-md-4";
    const urlInput = document.createElement("input");
    urlInput.type = "text";
    urlInput.name = "ql_url[]";
    urlInput.className = "form-control form-control-sm";
    urlInput.placeholder = "URL (e.g. /notices)";
    urlInput.required = true;
    urlCol.appendChild(urlInput);

    const colorCol = document.createElement("div");
    colorCol.className = "col-md-2";
    const colorInput = document.createElement("input");
    colorInput.type = "color";
    colorInput.name = "ql_color[]";
    colorInput.className = "form-control form-control-sm form-control-color w-100";
    colorInput.value = "#1b365d";
    colorInput.title = "Button Color";
    colorCol.appendChild(colorInput);

    const iconCol = document.createElement("div");
    iconCol.className = "col-md-2";
    const iconInput = document.createElement("input");
    iconInput.type = "text";
    iconInput.name = "ql_icon[]";
    iconInput.className = "form-control form-control-sm";
    iconInput.placeholder = "fa-link";
    iconInput.value = "fa-link";
    iconCol.appendChild(iconInput);

    const delCol = document.createElement("div");
    delCol.className = "col-md-1 d-grid";
    const delBtn = document.createElement("button");
    delBtn.type = "button";
    delBtn.className = "btn btn-xs btn-outline-danger";
    delBtn.title = "Remove";
    const trashIcon = document.createElement("i");
    trashIcon.className = "fa-solid fa-trash";
    delBtn.appendChild(trashIcon);
    delBtn.addEventListener("click", () => row.remove());
    delCol.appendChild(delBtn);

    row.append(labelCol, urlCol, colorCol, iconCol, delCol);
    container.appendChild(row);
}

function handleHashSectionNavigation() {
    const hash = window.location.hash ? window.location.hash.substring(1) : "";
    if (!hash) return;

    const target = document.getElementById(hash);
    if (!target) return;

    if (target.classList.contains("principal-section")) {
        _revealPrincipalPanel();
        _switchPanelSection(".principal-section", hash, null);
    } else if (target.classList.contains("admin-section")) {
        _switchPanelSection(".admin-section", hash, null);
    }
}

function filterStudentDirectory() {
    const classId = document.getElementById("studentClassFilter")?.value || "";
    const query = (document.getElementById("studentSearchInput")?.value || "").toLowerCase().trim();
    const table = document.getElementById("principalStudentTable");
    const badge = document.getElementById("studentCountBadge");
    if (!table) return;

    let visibleCount = 0;
    const rows = table.querySelectorAll("tbody tr[data-class-id]");
    rows.forEach((row) => {
        const matchesClass = !classId || row.getAttribute("data-class-id") === classId;
        const matchesText = !query || row.innerText.toLowerCase().includes(query);
        const show = matchesClass && matchesText;
        row.style.display = show ? "" : "none";
        if (show) visibleCount += 1;
    });

    if (badge) {
        badge.textContent = String(visibleCount);
    }
}

function openStudentIdCard(name, admNo, rollNo, className, guardian, phone) {
    const card = document.getElementById("studentIdCardPreview");
    const nameEl = document.getElementById("idCardName");
    const metaEl = document.getElementById("idCardMeta");
    if (!card || !nameEl || !metaEl) return;

    nameEl.textContent = name || "";
    metaEl.textContent = `Adm No: ${admNo || "-"} | Roll No: ${rollNo || "-"} | Class: ${className || "-"} | Guardian: ${guardian || "-"} (${phone || "-"})`;
    card.classList.remove("d-none");
}
function syncPrincipalNotices() {
    try {
        const cleanNotices = notices.map((n) => ({
            id: n.id,
            title: n.title,
            description: n.description,
            date: n.date,
            important: Boolean(n.important),
            published: Boolean(n.published),
            pdfName: n.pdf ? n.pdf.name : null,
            imageName: n.image ? n.image.name : null
        }));
        localStorage.setItem("principalNotices_v1", JSON.stringify(cleanNotices));
        window.dispatchEvent(new Event("principalNoticesUpdated"));
    } catch (err) {
        console.warn("Unable to sync principal notices:", err);
    }
}

document.addEventListener("DOMContentLoaded", () => {
    toggleQFields();
    handleHashSectionNavigation();
});

window.addEventListener("hashchange", handleHashSectionNavigation);
window.addEventListener("beforeunload", clearExamTimers);