const API_BASE = "http://127.0.0.1:5000";

document.addEventListener("DOMContentLoaded", () => {
    const currentPath = window.location.pathname.toLowerCase();
    const isPatientPage =
        currentPath.includes("/patient/") && !currentPath.includes("login.html");
    const isCaregiverPage =
        currentPath.includes("/caregiver/") &&
        !currentPath.includes("login.html") &&
        !currentPath.includes("accept-invitation.html");

    // ======================================
    // 1. REGISTRATION FORM (register.html)
    // ======================================
    const roleSelect = document.getElementById("role");
    const phoneGroup = document.getElementById("phoneGroup");
    const doctorFields = document.getElementById("doctorFields");
    const registerForm = document.getElementById("registerForm");

    const params = new URLSearchParams(window.location.search);
    const inviteToken = params.get("invite") || "";

    function updateRoleFields() {
        if (!roleSelect) return;
        const isDoctor = roleSelect.value === "doctor";
        if (doctorFields) doctorFields.style.display = isDoctor ? "block" : "none";
        if (phoneGroup) phoneGroup.style.display = isDoctor ? "none" : "block";
    }

    if (roleSelect) {
        roleSelect.addEventListener("change", updateRoleFields);

        if (inviteToken) {
            roleSelect.value = "caregiver";
            roleSelect.disabled = true;
            updateRoleFields();

            fetch(`${API_BASE}/api/caregiver/invite/${inviteToken}`)
                .then((res) => res.json())
                .then((data) => {
                    if (data.caregiver_email) {
                        const emailInput = document.getElementById("email");
                        if (emailInput) emailInput.value = data.caregiver_email;
                    }
                })
                .catch((err) => console.error("Invite check error:", err));
        } else {
            updateRoleFields();
        }
    }

    if (registerForm) {
        registerForm.addEventListener("submit", async (e) => {
            e.preventDefault();

            const role = document.getElementById("role").value;
            const payload = {
                role,
                fullName: document.getElementById("fullName").value.trim(),
                email: document.getElementById("email").value.trim(),
                password: document.getElementById("password").value,
                phone: document.getElementById("phone").value.trim(),
                registrationNo: document.getElementById("registrationNo").value.trim(),
                facility: document.getElementById("facility").value.trim(),
                inviteToken
            };

            try {
                const res = await fetch(`${API_BASE}/api/register`, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify(payload)
                });

                const data = await res.json();
                if (!res.ok) {
                    alert(data.error || data.message || "Registration failed.");
                    return;
                }

                alert("Account created! Redirecting to login...");
                window.location.href = `${role}/login.html`;
            } catch (err) {
                console.error("Register fetch error:", err);
                alert("Could not reach the server. Make sure Flask is running.");
            }
        });
    }

    // ======================================
    // 2. LOGIN FORMS (patient, doctor, caregiver, admin)
    // ======================================
    function setupLoginForm(formId, role, redirectPage) {
        const form = document.getElementById(formId);
        if (!form) return;

        form.addEventListener("submit", async (e) => {
            e.preventDefault();

            const email = document.getElementById("email").value.trim();
            const password = document.getElementById("password").value;

            try {
                const res = await fetch(`${API_BASE}/api/login/${role}`, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ email, password })
                });

                const data = await res.json();
                if (!res.ok) {
                    alert(data.error || data.message || "Invalid email or password.");
                    return;
                }

                // Clear any previous role's IDs before saving the new session
                localStorage.removeItem("patient_id");
                localStorage.removeItem("doctor_id");
                localStorage.removeItem("caregiver_id");
                localStorage.removeItem("admin_id");
                localStorage.removeItem("linked_patient_id");

                localStorage.setItem("currentUser", JSON.stringify(data));
                localStorage.setItem("role", role);
                localStorage.setItem("full_name", data.full_name || "");
                if (data.patient_id) localStorage.setItem("patient_id", data.patient_id);
                if (data.doctor_id) localStorage.setItem("doctor_id", data.doctor_id);
                if (data.caregiver_id) localStorage.setItem("caregiver_id", data.caregiver_id);
                if (data.admin_id) localStorage.setItem("admin_id", data.admin_id);
                if (data.linked_patient_id) localStorage.setItem("linked_patient_id", data.linked_patient_id);

                window.location.href = redirectPage;
            } catch (err) {
                console.error(`${role} login error:`, err);
                alert("Could not reach the server. Make sure Flask is running.");
            }
        });
    }

    setupLoginForm("patientLoginForm", "patient", "patient.html");
    setupLoginForm("doctorLoginForm", "doctor", "doctor.html");
    setupLoginForm("caregiverLoginForm", "caregiver", "caregiver.html");
    setupLoginForm("adminLoginForm", "admin", "admin.html");

    // ======================================
    // 3. CAREGIVER DASHBOARD COUNTS (HELP REQUESTS & DOSE UPDATES)
    // ======================================
    const caregiverId = Number(localStorage.getItem("caregiver_id"));
    const helpRequestsCountEl = document.getElementById("helpRequestsCount");
    const doseUpdatesCountEl = document.getElementById("doseUpdatesCount");

    if (isCaregiverPage && caregiverId && helpRequestsCountEl) {
        fetch(`${API_BASE}/api/help-requests/caregiver/${caregiverId}`)
            .then((res) => res.json())
            .then((data) => {
                if (Array.isArray(data)) {
                    helpRequestsCountEl.textContent = data.length;
                }
            })
            .catch((err) => console.error("Help request count error:", err));
    }

    if (isCaregiverPage && caregiverId && doseUpdatesCountEl) {
        fetch(`${API_BASE}/api/dose-logs/caregiver/${caregiverId}`)
            .then((res) => res.json())
            .then((data) => {
                if (Array.isArray(data)) {
                    doseUpdatesCountEl.textContent = data.length;
                }
            })
            .catch((err) => console.error("Dose updates count error:", err));
    }

    // ======================================
    // 4. ADD MEDICATION FORM (patient medications page)
    // ======================================
    const medicationForm = document.getElementById("medicationForm");
    if (medicationForm) {
        const frequencySelect = document.getElementById("frequency");
        const timeContainer = document.getElementById("timeInputsContainer");

        if (frequencySelect && timeContainer) {
            frequencySelect.addEventListener("change", () => {
                let count = 1;
                if (frequencySelect.value === "Twice a day") count = 2;
                else if (frequencySelect.value === "Three times a day") count = 3;

                const labels = ["Morning / Dose 1", "Afternoon / Dose 2", "Evening / Dose 3"];
                timeContainer.innerHTML = "";

                for (let i = 0; i < count; i++) {
                    const wrapper = document.createElement("div");
                    wrapper.innerHTML = `
                        <small style="display:block; color:#555; margin-bottom:2px;">${count > 1 ? labels[i] : "Time"}</small>
                        <input type="time" class="med-time-input" required>
                    `;
                    timeContainer.appendChild(wrapper);
                }
            });
        }

        medicationForm.addEventListener("submit", async (e) => {
            e.preventDefault();

            const patientId = Number(localStorage.getItem("patient_id"));
            if (!patientId) {
                alert("Please log in as a patient before adding a medication.");
                return;
            }

            const reminderTimes = Array.from(document.querySelectorAll(".med-time-input"))
                .map((input) => input.value.trim())
                .filter(Boolean)
                .join(", ");

            const payload = {
                patient_id: patientId,
                medication_name: document.getElementById("medication-name")?.value.trim() || "",
                dosage: document.getElementById("dosage")?.value.trim() || "",
                frequency: document.getElementById("frequency")?.value.trim() || "",
                reminder_time: reminderTimes,
                start_date: document.getElementById("start-date")?.value.trim() || "",
                notes: document.getElementById("notes")?.value.trim() || ""
            };

            try {
                const res = await fetch(`${API_BASE}/api/medications`, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify(payload)
                });

                const data = await res.json().catch(() => ({}));
                if (!res.ok) {
                    alert(data.message || data.error || "Could not add medication.");
                    return;
                }

                alert("Medication added successfully!");
                medicationForm.reset();

                if (timeContainer) {
                    timeContainer.innerHTML = `<input type="time" class="med-time-input" required>`;
                }

                if (typeof loadPatientMedications === "function") {
                    await loadPatientMedications();
                } else {
                    window.location.reload();
                }
            } catch (err) {
                console.error("Add medication error:", err);
                alert("Could not reach the server. Make sure Flask is running.");
            }
        });
    }

    // ======================================
    // 5. MEDICATION REMINDER NOTIFICATIONS (PATIENT PAGES ONLY)
    // ======================================
    const loggedInRole = localStorage.getItem("role");
    const loggedInPatientId = Number(localStorage.getItem("patient_id"));

    if (isPatientPage && loggedInRole === "patient" && loggedInPatientId) {
        if ("Notification" in window && Notification.permission === "default") {
            Notification.requestPermission();
        }

        function getHandledReminders() {
            return JSON.parse(localStorage.getItem("handledReminders") || "[]");
        }

        function markReminderHandled(key) {
            const list = getHandledReminders();
            if (!list.includes(key)) {
                list.push(key);
                localStorage.setItem("handledReminders", JSON.stringify(list));
            }
        }

        function getOrCreateReminderBanner() {
            let banner = document.getElementById("reminderBanner");
            if (!banner) {
                banner = document.createElement("div");
                banner.id = "reminderBanner";
                banner.style.cssText =
                    "display: none; background-color: #f3effa; border-left: 5px solid #6b4c9a; color: #2e1f47; padding: 14px 20px; margin: 16px auto; max-width: 1100px; border-radius: 6px; justify-content: space-between; align-items: center; gap: 12px;";
                banner.innerHTML = `
                    <span id="reminderMessage"></span>
                    <button type="button" id="reminderTakenBtn" class="btn">Mark Taken</button>
                `;
                const main = document.querySelector("main") || document.body;
                main.prepend(banner);
            }
            return banner;
        }

        const browserNotified = new Set();

        async function checkMedicationReminders() {
            try {
                const res = await fetch(`${API_BASE}/api/medications/${loggedInPatientId}`);
                const meds = await res.json();
                if (!res.ok || !Array.isArray(meds)) return;

                const now = new Date();
                const nowMins = now.getHours() * 60 + now.getMinutes();
                const today = now.toISOString().split("T")[0];
                const handled = getHandledReminders();

                let dueMed = null;
                let dueTime = "";

                for (const med of meds) {
                    const times = (med.reminder_time || "")
                        .split(",")
                        .map((t) => t.trim().slice(0, 5))
                        .filter(Boolean);

                    for (const t of times) {
                        const [h, m] = t.split(":").map(Number);
                        const scheduledMins = h * 60 + m;
                        const key = `${med.med_id}-${today}-${t}`;

                        if (nowMins >= scheduledMins && nowMins < scheduledMins + 30 && !handled.includes(key)) {
                            dueMed = med;
                            dueTime = t;
                            break;
                        }
                    }
                    if (dueMed) break;
                }

                const banner = getOrCreateReminderBanner();
                if (!dueMed) {
                    banner.style.display = "none";
                    return;
                }

                const key = `${dueMed.med_id}-${today}-${dueTime}`;
                const msg = document.getElementById("reminderMessage");
                const btn = document.getElementById("reminderTakenBtn");

                msg.innerHTML = `<strong>Medication Reminder (${dueTime}):</strong> Time to take ${dueMed.medication_name} (${dueMed.strength || dueMed.dosage || ""}).`;
                banner.style.display = "flex";

                if ("Notification" in window && Notification.permission === "granted" && !browserNotified.has(key)) {
                    new Notification("Medication Reminder", {
                        body: `Time to take ${dueMed.medication_name} (${dueMed.strength || dueMed.dosage || ""}) — ${dueTime}.`
                    });
                    browserNotified.add(key);
                }

                btn.onclick = async () => {
                    btn.disabled = true;
                    btn.textContent = "Saving...";
                    try {
                        const logRes = await fetch(`${API_BASE}/api/dose-logs`, {
                            method: "POST",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({
                                schedule_id: dueMed.schedule_id || null,
                                med_id: dueMed.med_id,
                                dose_date: today,
                                status: "taken"
                            })
                        });
                        if (logRes.ok) {
                            markReminderHandled(key);
                            banner.style.display = "none";
                            if (typeof loadPatientMedications === "function") {
                                loadPatientMedications();
                            }
                            checkMedicationReminders();
                        }
                    } catch (err) {
                        console.error("Reminder dose log error:", err);
                    } finally {
                        btn.disabled = false;
                        btn.textContent = "Mark Taken";
                    }
                };
            } catch (err) {
                console.error("Reminder check error:", err);
            }
        }

        checkMedicationReminders();
        setInterval(checkMedicationReminders, 60000);
    }

    // ======================================
    // 6. CAREGIVER DOSE ALERTS & TAKEN CONFIRMATIONS (CAREGIVER PAGES ONLY)
    // ======================================
    if (isCaregiverPage && loggedInRole === "caregiver" && caregiverId) {
        if ("Notification" in window && Notification.permission === "default") {
            Notification.requestPermission();
        }

        function getOrCreateCaregiverBanner(id, bgColor, borderColor, textColor, btnColor) {
            let banner = document.getElementById(id);
            if (!banner) {
                banner = document.createElement("div");
                banner.id = id;
                banner.style.cssText =
                    `display: none; background-color: ${bgColor}; border-left: 5px solid ${borderColor}; color: ${textColor}; padding: 14px 20px; margin: 16px auto; max-width: 1100px; border-radius: 6px; justify-content: space-between; align-items: center; gap: 12px;`;
                banner.innerHTML = `
                    <div id="${id}Message"></div>
                    <button type="button" id="${id}Dismiss" class="btn" style="background-color: ${btnColor};">Dismiss</button>
                `;
                const main = document.querySelector("main") || document.body;
                main.prepend(banner);

                document.getElementById(`${id}Dismiss`).addEventListener("click", () => {
                    banner.style.display = "none";
                });
            }
            return banner;
        }

        let lastMissedSignature = "";
        let lastTakenSignature = "";

        async function checkCaregiverDoseUpdates() {
            try {
                const [missedRes, logsRes] = await Promise.all([
                    fetch(`${API_BASE}/api/caregiver/${caregiverId}/missed-doses`),
                    fetch(`${API_BASE}/api/dose-logs/caregiver/${caregiverId}`)
                ]);

                const missedAlerts = missedRes.ok ? await missedRes.json() : [];
                const allLogs = logsRes.ok ? await logsRes.json() : [];
                const today = new Date().toISOString().split("T")[0];

                // 1. Green Banner: Doses marked Taken today
                const takenToday = Array.isArray(allLogs)
                    ? allLogs.filter(
                        (log) => log.dose_date === today && (log.status || "").toLowerCase() === "taken"
                    )
                    : [];

                const takenBanner = getOrCreateCaregiverBanner(
                    "caregiverTakenBanner",
                    "#eef9f1",
                    "#2e7d32",
                    "#1b4332",
                    "#2e7d32"
                );

                if (takenToday.length > 0) {
                    const takenSignature = JSON.stringify(takenToday.map((t) => t.dose_id));
                    if (takenSignature !== lastTakenSignature) {
                        const takenMsg = document.getElementById("caregiverTakenBannerMessage");
                        const takenItemsHtml = takenToday
                            .map(
                                (t) =>
                                    `<li><strong>${t.patient_name}</strong> — ${t.medication_name} ${t.strength || ""} <em>(Taken at ${t.logged_at || t.reminder_time || "today"})</em></li>`
                            )
                            .join("");

                        takenMsg.innerHTML = `
                            <strong>Dose Taken Confirmation (${takenToday.length}):</strong>
                            <ul style="margin: 6px 0 0 18px; padding: 0;">${takenItemsHtml}</ul>
                        `;
                        takenBanner.style.display = "flex";

                        if ("Notification" in window && Notification.permission === "granted") {
                            new Notification("Dose Taken Confirmation", {
                                body: `${takenToday[0].patient_name} marked ${takenToday[0].medication_name} as Taken.`
                            });
                        }
                        lastTakenSignature = takenSignature;
                    }
                } else {
                    takenBanner.style.display = "none";
                }

                // 2. Red Banner: Missed or Overdue doses today
                const missedBanner = getOrCreateCaregiverBanner(
                    "caregiverAlertBanner",
                    "#fdf2f2",
                    "#c0392b",
                    "#5c1a1b",
                    "#c0392b"
                );

                if (Array.isArray(missedAlerts) && missedAlerts.length > 0) {
                    const missedSignature = JSON.stringify(missedAlerts);
                    if (missedSignature !== lastMissedSignature) {
                        const missedMsg = document.getElementById("caregiverAlertBannerMessage");
                        const missedItemsHtml = missedAlerts
                            .map(
                                (a) =>
                                    `<li><strong>${a.patient_name}</strong> — ${a.medication_name} ${a.strength} (${a.time}) <em>[${a.reason}]</em></li>`
                            )
                            .join("");

                        missedMsg.innerHTML = `
                            <strong>Missed Dose Alert (${missedAlerts.length}):</strong>
                            <ul style="margin: 6px 0 0 18px; padding: 0;">${missedItemsHtml}</ul>
                        `;
                        missedBanner.style.display = "flex";

                        if ("Notification" in window && Notification.permission === "granted") {
                            new Notification("Caregiver Missed Dose Alert", {
                                body: `${missedAlerts[0].patient_name} has ${missedAlerts.length} missed/overdue medication dose(s) today.`
                            });
                        }
                        lastMissedSignature = missedSignature;
                    }
                } else {
                    missedBanner.style.display = "none";
                }
            } catch (err) {
                console.error("Caregiver dose update check error:", err);
            }
        }

        checkCaregiverDoseUpdates();
        setInterval(checkCaregiverDoseUpdates, 60000);
    }

    // ======================================
    // 7. DOCTOR CONSULTATION SUMMARIES & CLINICAL CHARTS (consultation-summaries.html)
    // ======================================
    const consultForm = document.getElementById("consultationForm");
    if (consultForm) {
        const patientSearchInput = document.getElementById("patientSearchInput");
        const consultPatient = document.getElementById("consultPatient");
        const consultDate = document.getElementById("consultDate");
        const followUpDate = document.getElementById("followUpDate");
        const consultSearchInput = document.getElementById("consultSearchInput");
        const consultationsTableBody = document.getElementById("consultationsTableBody");
        const patientSnapshot = document.getElementById("patientSnapshot");
        const snapshotMetrics = document.getElementById("snapshotMetrics");
        const snapshotFullLink = document.getElementById("snapshotFullLink");
        const logoutBtn = document.getElementById("logoutBtn");

        let allPatients = [];
        let allConsultations = [];
        let adherenceChartInstance = null;
        let seizureChartInstance = null;

        function getTodayLocalDate() {
            const now = new Date();
            const yyyy = now.getFullYear();
            const mm = String(now.getMonth() + 1).padStart(2, "0");
            const dd = String(now.getDate()).padStart(2, "0");
            return `${yyyy}-${mm}-${dd}`;
        }

        function initializeDateRestrictions() {
            const todayStr = getTodayLocalDate();
            consultDate.min = todayStr;
            consultDate.value = todayStr;
            followUpDate.min = todayStr;
        }

        initializeDateRestrictions();

        consultDate.addEventListener("change", () => {
            const todayStr = getTodayLocalDate();
            const minFollowUp = consultDate.value && consultDate.value > todayStr ? consultDate.value : todayStr;
            followUpDate.min = minFollowUp;
            if (followUpDate.value && followUpDate.value < minFollowUp) {
                followUpDate.value = "";
            }
        });

        if (logoutBtn) {
            logoutBtn.addEventListener("click", () => {
                localStorage.removeItem("doctor_id");
                localStorage.removeItem("full_name");
                localStorage.removeItem("role");
            });
        }

        function esc(value) {
            return String(value ?? "-")
                .replace(/&/g, "&amp;")
                .replace(/</g, "&lt;")
                .replace(/>/g, "&gt;")
                .replace(/"/g, "&quot;");
        }

        function renderFallbackDoughnut(container, takenCount, missedCount) {
            const total = takenCount + missedCount;
            const pct = total > 0 ? Math.round((takenCount / total) * 100) : 0;
            const radius = 52;
            const circumference = 2 * Math.PI * radius;
            const takenDash = total > 0 ? (takenCount / total) * circumference : 0;

            container.innerHTML = `
                <div style="display:flex; align-items:center; gap:18px;">
                    <svg width="130" height="130" viewBox="0 0 130 130">
                        <circle cx="65" cy="65" r="${radius}" fill="none" stroke="#d9534f" stroke-width="16" />
                        <circle cx="65" cy="65" r="${radius}" fill="none" stroke="#6b3fa0" stroke-width="16"
                            stroke-dasharray="${takenDash} ${circumference}"
                            transform="rotate(-90 65 65)" />
                        <text x="65" y="64" text-anchor="middle" font-size="16" font-weight="700" fill="#3a324a">${pct}%</text>
                        <text x="65" y="79" text-anchor="middle" font-size="10" fill="#6e6480">Adherence</text>
                    </svg>
                    <div style="font-size:13px; line-height:1.8;">
                        <div><span style="display:inline-block;width:10px;height:10px;background:#6b3fa0;border-radius:50%;margin-right:6px;"></span>Taken (${takenCount})</div>
                        <div><span style="display:inline-block;width:10px;height:10px;background:#d9534f;border-radius:50%;margin-right:6px;"></span>Missed (${missedCount})</div>
                    </div>
                </div>
            `;
        }

        function renderFallbackBars(container, countsByDate) {
            const entries = Object.entries(countsByDate);
            const maxVal = Math.max(...entries.map(([, count]) => count), 2) + 1;

            const barsHtml = entries
                .map(([dateLabel, count]) => {
                    const heightPct = Math.round((count / maxVal) * 115);
                    return `
                        <div style="display:flex; flex-direction:column; align-items:center; flex:1; max-width:72px;">
                            <span style="font-size:11px; font-weight:700; color:#522d80; margin-bottom:4px;">${count}</span>
                            <div style="width:32px; height:${heightPct}px; background:#6b3fa0; border-radius:6px 6px 0 0;"></div>
                            <span style="font-size:11px; color:#555; margin-top:6px;">${esc(dateLabel)}</span>
                        </div>
                    `;
                })
                .join("");

            container.innerHTML = `<div style="display:flex; align-items:flex-end; justify-content:center; gap:24px; width:100%; height:155px; padding-top:10px;">${barsHtml}</div>`;
        }

        function renderSnapshotCharts(data) {
            // 1. Medication Adherence Doughnut Chart
            const doseLogs = data.dose_logs || [];
            const adherenceWrap = document.getElementById("adherenceWrap");
            const adherenceEmpty = document.getElementById("adherenceEmptyNote");

            if (adherenceChartInstance) {
                adherenceChartInstance.destroy();
                adherenceChartInstance = null;
            }

            if (doseLogs.length === 0) {
                adherenceWrap.style.display = "none";
                adherenceEmpty.style.display = "block";
            } else {
                adherenceWrap.style.display = "flex";
                adherenceEmpty.style.display = "none";

                const takenCount = doseLogs.filter((d) => (d.status || "").toLowerCase() === "taken").length;
                const missedCount = doseLogs.filter((d) => (d.status || "").toLowerCase() === "missed").length;
                const totalCount = takenCount + missedCount;
                const adherencePct = totalCount > 0 ? Math.round((takenCount / totalCount) * 100) : 0;

                if (typeof window.Chart === "function") {
                    adherenceWrap.innerHTML = '<canvas id="snapshotAdherenceChart"></canvas>';
                    const adherenceCanvas = document.getElementById("snapshotAdherenceChart");

                    const centerTextPlugin = {
                        id: "centerTextPlugin",
                        afterDraw(chart) {
                            const { ctx, chartArea } = chart;
                            if (!chartArea) return;
                            const centerX = (chartArea.left + chartArea.right) / 2;
                            const centerY = (chartArea.top + chartArea.bottom) / 2;

                            ctx.save();
                            ctx.textAlign = "center";
                            ctx.textBaseline = "middle";
                            ctx.font = "700 18px sans-serif";
                            ctx.fillStyle = "#3a324a";
                            ctx.fillText(`${adherencePct}%`, centerX, centerY - 7);

                            ctx.font = "500 11px sans-serif";
                            ctx.fillStyle = "#6e6480";
                            ctx.fillText("Adherence", centerX, centerY + 11);
                            ctx.restore();
                        }
                    };

                    adherenceChartInstance = new window.Chart(adherenceCanvas, {
                        type: "doughnut",
                        data: {
                            labels: [`Taken (${takenCount})`, `Missed (${missedCount})`],
                            datasets: [{
                                data: [takenCount, missedCount],
                                backgroundColor: ["#6b3fa0", "#d9534f"],
                                borderWidth: 2,
                                borderColor: "#ffffff"
                            }]
                        },
                        options: {
                            responsive: true,
                            maintainAspectRatio: false,
                            cutout: "68%",
                            plugins: {
                                legend: {
                                    position: "bottom",
                                    labels: {
                                        usePointStyle: true,
                                        padding: 14,
                                        font: { size: 12 }
                                    }
                                }
                            }
                        },
                        plugins: [centerTextPlugin]
                    });
                } else {
                    renderFallbackDoughnut(adherenceWrap, takenCount, missedCount);
                }
            }

            // 2. Seizure Frequency Bar Chart
            const seizures = data.seizures || [];
            const seizureWrap = document.getElementById("seizureWrap");
            const seizureEmpty = document.getElementById("seizureEmptyNote");

            if (seizureChartInstance) {
                seizureChartInstance.destroy();
                seizureChartInstance = null;
            }

            if (seizures.length === 0) {
                seizureWrap.style.display = "none";
                seizureEmpty.style.display = "block";
            } else {
                seizureWrap.style.display = "flex";
                seizureEmpty.style.display = "none";

                const countsByDate = {};
                [...seizures].reverse().forEach((s) => {
                    const dt = s.record_date || "Unknown";
                    countsByDate[dt] = (countsByDate[dt] || 0) + 1;
                });

                const counts = Object.values(countsByDate);
                const maxSeizures = Math.max(...counts, 2);

                if (typeof window.Chart === "function") {
                    seizureWrap.innerHTML = '<canvas id="snapshotSeizureChart"></canvas>';
                    const seizureCanvas = document.getElementById("snapshotSeizureChart");
                    seizureChartInstance = new window.Chart(seizureCanvas, {
                        type: "bar",
                        data: {
                            labels: Object.keys(countsByDate),
                            datasets: [{
                                label: "Seizures Logged",
                                data: counts,
                                backgroundColor: "#6b3fa0",
                                hoverBackgroundColor: "#522d80",
                                borderRadius: 6,
                                maxBarThickness: 36
                            }]
                        },
                        options: {
                            responsive: true,
                            maintainAspectRatio: false,
                            scales: {
                                x: {
                                    grid: { display: false },
                                    ticks: { maxRotation: 0 }
                                },
                                y: {
                                    beginAtZero: true,
                                    suggestedMax: maxSeizures + 1,
                                    ticks: {
                                        stepSize: 1,
                                        precision: 0
                                    }
                                }
                            },
                            plugins: {
                                legend: { display: false }
                            }
                        }
                    });
                } else {
                    renderFallbackBars(seizureWrap, countsByDate);
                }
            }
        }

        async function loadPatientSnapshot(patientId) {
            if (!patientId) {
                patientSnapshot.style.display = "none";
                return;
            }

            try {
                const response = await fetch(`${API_BASE}/api/doctor/patient-summary/${patientId}`);
                if (!response.ok) return;
                const data = await response.json();

                const adherence = data.stats.adherence_rate !== null
                    ? `${data.stats.adherence_rate}%`
                    : "No logs";

                snapshotMetrics.innerHTML = `
                    <span><strong>Patient:</strong> ${esc(data.patient.full_name)}</span>
                    <span><strong>Active Meds:</strong> ${data.stats.active_medications}</span>
                    <span><strong>Seizures Logged:</strong> ${data.stats.total_seizures}</span>
                    <span><strong>Adherence:</strong> ${adherence}</span>
                `;
                snapshotFullLink.href = `shared-summaries.html?patient_id=${patientId}`;
                patientSnapshot.style.display = "block";
                renderSnapshotCharts(data);
            } catch (error) {
                console.error("Load snapshot error:", error);
            }
        }

        function renderPatientOptions(patientsList, selectedId = "") {
            if (patientsList.length === 0) {
                consultPatient.innerHTML = '<option value="">No matching patients found</option>';
                patientSnapshot.style.display = "none";
                return;
            }

            consultPatient.innerHTML =
                '<option value="">-- Select a patient --</option>' +
                patientsList.map((p) =>
                    `<option value="${p.patient_id}">${esc(p.full_name)} (${esc(p.email)})</option>`
                ).join("");

            if (selectedId && patientsList.some((p) => String(p.patient_id) === String(selectedId))) {
                consultPatient.value = selectedId;
            } else if (patientsList.length === 1 && patientSearchInput.value.trim() !== "") {
                consultPatient.value = patientsList[0].patient_id;
                loadPatientSnapshot(patientsList[0].patient_id);
            }
        }

        async function loadPatientsDropdown() {
            try {
                const response = await fetch(`${API_BASE}/api/doctor/overview`);
                const data = await response.json();

                allPatients = data.patients || [];
                const preselected = new URLSearchParams(window.location.search).get("patient_id") || "";
                renderPatientOptions(allPatients, preselected);

                if (preselected) {
                    loadPatientSnapshot(preselected);
                }
            } catch (error) {
                console.error("Load patients dropdown error:", error);
                consultPatient.innerHTML = '<option value="">Could not load patients</option>';
            }
        }

        patientSearchInput.addEventListener("input", () => {
            const q = patientSearchInput.value.trim().toLowerCase();
            const currentSelected = consultPatient.value;

            const filtered = allPatients.filter((p) =>
                (p.full_name || "").toLowerCase().includes(q) ||
                (p.email || "").toLowerCase().includes(q)
            );

            renderPatientOptions(filtered, currentSelected);
        });

        function renderConsultations(list) {
            if (list.length === 0) {
                consultationsTableBody.innerHTML =
                    '<tr><td colspan="7" class="empty-message">No consultation summaries found.</td></tr>';
                return;
            }

            consultationsTableBody.innerHTML = list.map((rec) => `
                <tr>
                    <td><strong>${esc(rec.consultation_date)}</strong></td>
                    <td>${esc(rec.patient_name)}</td>
                    <td>${esc(rec.diagnosis)}</td>
                    <td>${esc(rec.treatment_plan || "-")}</td>
                    <td>${esc(rec.follow_up_date || "-")}</td>
                    <td>${esc(rec.doctor_name)}</td>
                    <td>
                        <button type="button" class="btn-sm btn-view view-consult-btn" data-id="${rec.consultation_id}">View</button>
                    </td>
                </tr>
            `).join("");
        }

        consultationsTableBody.addEventListener("click", (event) => {
            const btn = event.target.closest(".view-consult-btn");
            if (!btn) return;

            const consultationId = Number(btn.dataset.id);
            const rec = allConsultations.find((c) => c.consultation_id === consultationId);
            if (!rec) return;

            alert(
                `Consultation Summary\n\n` +
                `Date: ${rec.consultation_date}\n` +
                `Patient: ${rec.patient_name}\n` +
                `Doctor: ${rec.doctor_name}\n` +
                `Assessment: ${rec.diagnosis}\n` +
                `Treatment Plan: ${rec.treatment_plan || "None specified"}\n` +
                `Additional Notes: ${rec.notes || "None"}\n` +
                `Next Follow-Up: ${rec.follow_up_date || "Not scheduled"}`
            );
        });

        async function loadConsultations() {
            try {
                const response = await fetch(`${API_BASE}/api/doctor/consultations`);
                if (!response.ok) throw new Error(`Server returned ${response.status}`);

                allConsultations = await response.json();
                renderConsultations(allConsultations);
            } catch (error) {
                console.error("Load consultations error:", error);
                consultationsTableBody.innerHTML =
                    '<tr><td colspan="7" class="empty-message">Could not load consultations from backend.</td></tr>';
            }
        }

        consultPatient.addEventListener("change", () => {
            loadPatientSnapshot(consultPatient.value);
        });

        consultSearchInput.addEventListener("input", () => {
            const q = consultSearchInput.value.trim().toLowerCase();
            const filtered = allConsultations.filter((rec) =>
                (rec.patient_name || "").toLowerCase().includes(q) ||
                (rec.diagnosis || "").toLowerCase().includes(q) ||
                (rec.doctor_name || "").toLowerCase().includes(q) ||
                (rec.treatment_plan || "").toLowerCase().includes(q)
            );
            renderConsultations(filtered);
        });

        consultForm.addEventListener("submit", async (event) => {
            event.preventDefault();

            const doctorId = localStorage.getItem("doctor_id");
            if (!doctorId) {
                alert("Please log in as an approved doctor first.");
                window.location.href = "login.html";
                return;
            }

            const todayStr = getTodayLocalDate();
            if (!consultDate.value || consultDate.value < todayStr) {
                alert("Consultation date cannot be in the past. Please select today or a future date.");
                return;
            }

            if (followUpDate.value && followUpDate.value < consultDate.value) {
                alert("Next follow-up date cannot be earlier than the consultation date.");
                return;
            }

            const payload = {
                doctor_id: Number(doctorId),
                patient_id: Number(consultPatient.value),
                consultation_date: consultDate.value,
                diagnosis: document.getElementById("diagnosis").value.trim(),
                follow_up_date: followUpDate.value,
                treatment_plan: document.getElementById("treatmentPlan").value.trim(),
                notes: document.getElementById("consultNotes").value.trim()
            };

            try {
                const response = await fetch(`${API_BASE}/api/doctor/consultations`, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify(payload)
                });

                const result = await response.json();
                if (response.ok) {
                    alert(result.message);
                    consultForm.reset();
                    initializeDateRestrictions();
                    patientSearchInput.value = "";
                    renderPatientOptions(allPatients);
                    patientSnapshot.style.display = "none";
                    loadConsultations();
                } else {
                    alert(result.error || result.message || "Could not save consultation summary.");
                }
            } catch (error) {
                console.error("Save consultation error:", error);
                alert("Could not connect to the backend.");
            }
        });

        loadPatientsDropdown();
        loadConsultations();
    }
});