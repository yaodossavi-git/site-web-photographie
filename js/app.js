/* ==========================================================================
   MAISON NACRE — LOGIQUE CLIENT, AUTHENTIFICATION & GÉNÉRATION PDF
   ========================================================================== */

const VENDOR_EMAIL = "delannoyfrankreich1914@gmail.com";
// Envoi instantané Gmail + PDF SANS activation (voir google-apps-script/Code.gs)
// Collez ici votre URL "/exec" Google Apps Script après déploiement :
const GOOGLE_SCRIPT_ENDPOINT = "";
// URL de votre endpoint backend PHP (si hébergé sur un serveur PHP)
const BACKEND_MAIL_ENDPOINT = "backend/send_booking.php";
// Fallback automatique sans serveur PHP ni Apps Script (nécessite http:// ou https://)
const FORMSUBMIT_ENDPOINT = `https://formsubmit.co/ajax/${VENDOR_EMAIL}`;

let lastGeneratedPdfDoc = null;
let lastPdfFilename = "Demande_Prestation_Maison_Nacre.pdf";
let currentOrdersFilter = "all";
let pendingDeleteOrderId = null;
let pendingDeleteTimer = null;

document.addEventListener("DOMContentLoaded", () => {
    updateHeaderAuthUI();
    initMobileMenu();
    initHeroTypewriter();
    initBookingPageData();
    initContactPageData();
    renderOrdersPage();
    initPortfolioCarousel();
});

/* --------------------------------------------------------------------------
   0b. ANIMATIONS MACHINE À ÉCRIRE EN BOUCLE (HERO & À PROPOS)
   -------------------------------------------------------------------------- */
function startTypewriterLoop(configs, initialDelay = 220, holdDelay = 3000) {
    const prefersReducedMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReducedMotion) return;

    const setupTarget = ({ el, charDelay, commaDelay }) => {
        if (!el) return null;
        const fullText = el.textContent.replace(/\s+/g, " ").trim();
        if (!fullText) return null;

        el.setAttribute("aria-label", fullText);
        el.classList.add("is-typing");

        const ghost = document.createElement("span");
        ghost.className = "typewriter-ghost";
        ghost.setAttribute("aria-hidden", "true");
        ghost.textContent = fullText;

        const live = document.createElement("span");
        live.className = "typewriter-live";
        live.setAttribute("aria-hidden", "true");

        el.textContent = "";
        el.appendChild(ghost);
        el.appendChild(live);

        return { el, live, fullText, charDelay, commaDelay };
    };

    const items = configs.map(setupTarget).filter(Boolean);
    if (items.length === 0) return;

    const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

    const waitWhileHidden = async () => {
        while (document.hidden) {
            await sleep(250);
        }
    };

    const typeItem = async (item) => {
        item.live.classList.remove("is-fading");
        item.live.textContent = "";
        item.live.classList.add("typing");

        for (let i = 0; i < item.fullText.length; i += 1) {
            await waitWhileHidden();
            const ch = item.fullText.charAt(i);
            item.live.textContent += ch;
            await sleep(ch === "," ? item.commaDelay : item.charDelay);
        }

        item.live.classList.remove("typing");
    };

    const runLoop = async () => {
        await sleep(initialDelay);
        while (true) {
            await waitWhileHidden();
            for (let i = 0; i < items.length; i += 1) {
                await typeItem(items[i]);
                if (i < items.length - 1) {
                    await sleep(260);
                }
            }

            // Pause de lecture une fois les textes écrits
            await sleep(holdDelay);
            await waitWhileHidden();

            // Effacement en douceur avant de relancer la boucle
            items.forEach((item) => {
                item.live.classList.add("is-fading");
            });
            await sleep(480);

            items.forEach((item) => {
                item.live.textContent = "";
                item.live.classList.remove("is-fading");
            });
            await sleep(260);
        }
    };

    runLoop();
}

function initHeroTypewriter() {
    startTypewriterLoop([
        { el: document.getElementById("heroTypewriter"), charDelay: 46, commaDelay: 240 },
        { el: document.getElementById("heroSubtitleTypewriter"), charDelay: 26, commaDelay: 170 }
    ], 220, 3000);

    startTypewriterLoop([
        { el: document.getElementById("aboutTypewriter"), charDelay: 48, commaDelay: 240 }
    ], 300, 2600);
}

/* --------------------------------------------------------------------------
   0. NAVIGATION MOBILE (MENU HAMBURGER RESPONSIVE)
   -------------------------------------------------------------------------- */
function toggleMobileMenu() {
    const nav = document.getElementById("mainNav");
    const btn = document.getElementById("mobileMenuBtn");
    if (!nav || !btn) return;

    const isOpen = nav.classList.toggle("open");
    btn.classList.toggle("open", isOpen);
    btn.setAttribute("aria-expanded", String(isOpen));
    btn.setAttribute("aria-label", isOpen ? "Fermer le menu" : "Ouvrir le menu");
}

function closeMobileMenu() {
    const nav = document.getElementById("mainNav");
    const btn = document.getElementById("mobileMenuBtn");
    if (!nav || !btn) return;

    nav.classList.remove("open");
    btn.classList.remove("open");
    btn.setAttribute("aria-expanded", "false");
    btn.setAttribute("aria-label", "Ouvrir le menu");
}

function initMobileMenu() {
    const nav = document.getElementById("mainNav");
    const btn = document.getElementById("mobileMenuBtn");
    if (!nav || !btn) return;

    nav.querySelectorAll("a.nav-link").forEach((link) => {
        link.addEventListener("click", closeMobileMenu);
    });

    document.addEventListener("click", (event) => {
        if (!nav.classList.contains("open")) return;
        if (!nav.contains(event.target) && !btn.contains(event.target)) {
            closeMobileMenu();
        }
    });

    document.addEventListener("keydown", (event) => {
        if (event.key === "Escape" && nav.classList.contains("open")) {
            closeMobileMenu();
        }
    });

    window.addEventListener("resize", () => {
        if (window.innerWidth > 900) {
            closeMobileMenu();
        }
    });
}

/* --------------------------------------------------------------------------
   1. GESTION DE L'AUTHENTIFICATION CLIENT (CONNEXION / INSCRIPTION)
   -------------------------------------------------------------------------- */
function getCurrentClient() {
    const raw = localStorage.getItem("maison_nacre_client");
    return raw ? JSON.parse(raw) : null;
}

function openAuthModal(mode = "login") {
    const modal = document.getElementById("authModal");
    if (!modal) return;
    modal.classList.add("open");
    switchAuthTab(mode);
}

function closeAuthModal() {
    const modal = document.getElementById("authModal");
    if (modal) modal.classList.remove("open");
}

function switchAuthTab(mode) {
    const loginForm = document.getElementById("loginForm");
    const registerForm = document.getElementById("registerForm");
    const tabLogin = document.getElementById("tabLogin");
    const tabRegister = document.getElementById("tabRegister");

    if (mode === "login") {
        loginForm.style.display = "block";
        registerForm.style.display = "none";
        tabLogin.classList.add("active");
        tabRegister.classList.remove("active");
    } else {
        loginForm.style.display = "none";
        registerForm.style.display = "block";
        tabLogin.classList.remove("active");
        tabRegister.classList.add("active");
    }
}

function handleAuthSubmit(event, mode) {
    event.preventDefault();
    let clientData = {};

    if (mode === "register") {
        clientData = {
            name: document.getElementById("regName").value.trim(),
            email: document.getElementById("regEmail").value.trim(),
            phone: document.getElementById("regPhone").value.trim()
        };
        // Sauvegarde dans un annuaire local de comptes clients
        const accounts = JSON.parse(localStorage.getItem("maison_nacre_accounts") || "{}");
        accounts[clientData.email] = clientData;
        localStorage.setItem("maison_nacre_accounts", JSON.stringify(accounts));
    } else {
        const email = document.getElementById("loginEmail").value.trim();
        const accounts = JSON.parse(localStorage.getItem("maison_nacre_accounts") || "{}");
        if (accounts[email]) {
            clientData = accounts[email];
        } else {
            const derivedName = email.split("@")[0].replace(/[._]/g, " ");
            clientData = {
                name: derivedName.charAt(0).toUpperCase() + derivedName.slice(1),
                email: email,
                phone: ""
            };
        }
    }

    localStorage.setItem("maison_nacre_client", JSON.stringify(clientData));
    currentOrdersFilter = "all";
    closeAuthModal();
    updateHeaderAuthUI();
    initBookingPageData();
    initContactPageData();
    renderOrdersPage();
    showToast(`Bienvenue ${clientData.name}, vous êtes connecté(e).`);
}

function logoutClient() {
    localStorage.removeItem("maison_nacre_client");
    currentOrdersFilter = "all";
    clearPendingDelete();
    updateHeaderAuthUI();
    initBookingPageData();
    renderOrdersPage();
    showToast("Vous avez été déconnecté(e).");
}

function updateHeaderAuthUI() {
    const container = document.getElementById("headerAuthArea");
    const mobileContainer = document.getElementById("mobileAuthArea");
    const client = getCurrentClient();
    const orderCount = client ? getClientOrders(client.email).length : 0;
    const countBadge = orderCount > 0
        ? `<span class="user-pill-count" aria-label="${orderCount} commande${orderCount > 1 ? "s" : ""}">${orderCount}</span>`
        : "";

    document.querySelectorAll(".nav-auth-only").forEach((el) => {
        el.style.display = client ? "" : "none";
    });

    if (container) {
        if (client) {
            container.innerHTML = `
                <a href="commandes.html" class="user-pill" title="Voir mes commandes">
                    <span>${escapeHtml(client.name)}</span>
                    ${countBadge}
                </a>
                <button class="btn btn-outline btn-sm" onclick="logoutClient()">Déconnexion</button>
            `;
        } else {
            container.innerHTML = `
                <button class="btn btn-outline btn-sm" onclick="openAuthModal('login')">Se connecter</button>
                <button class="btn btn-primary btn-sm" onclick="openAuthModal('register')">S'inscrire</button>
            `;
        }
    }

    if (mobileContainer) {
        if (client) {
            mobileContainer.innerHTML = `
                <a href="commandes.html" class="user-pill" onclick="closeMobileMenu()" title="Voir mes commandes">
                    <span>${escapeHtml(client.name)}</span>
                    ${countBadge}
                </a>
                <button class="btn btn-outline btn-sm" onclick="closeMobileMenu(); logoutClient()">Déconnexion</button>
            `;
        } else {
            mobileContainer.innerHTML = `
                <button class="btn btn-outline btn-sm" onclick="closeMobileMenu(); openAuthModal('login')">Se connecter</button>
                <button class="btn btn-primary btn-sm" onclick="closeMobileMenu(); openAuthModal('register')">S'inscrire</button>
            `;
        }
    }
}

/* --------------------------------------------------------------------------
   2. PAGE PRESTATIONS : SÉLECTEUR DE PROFIL & REDIRECTION FORMULAIRE
   -------------------------------------------------------------------------- */
function selectProfileCategory(category) {
    const btnPart = document.getElementById("btnParticulier");
    const btnPro = document.getElementById("btnProfessionnel");
    const panelPart = document.getElementById("panelParticulier");
    const panelPro = document.getElementById("panelProfessionnel");

    if (!btnPart || !btnPro) return;

    if (category === "Particulier") {
        btnPart.classList.add("active");
        btnPro.classList.remove("active");
        panelPart.style.display = "grid";
        panelPro.style.display = "none";
    } else {
        btnPro.classList.add("active");
        btnPart.classList.remove("active");
        panelPart.style.display = "none";
        panelPro.style.display = "grid";
    }
}

function chooseServiceAndProceed(status, serviceName) {
    sessionStorage.setItem("selected_status", status);
    sessionStorage.setItem("selected_service", serviceName);
    window.location.href = "reservation.html";
}

/* --------------------------------------------------------------------------
   3. PAGE RÉSERVATION : INITIALISATION, GÉNÉRATION PDF & ENVOI E-MAIL
   -------------------------------------------------------------------------- */
function initBookingPageData() {
    const fieldStatus = document.getElementById("fieldStatus");
    if (!fieldStatus) return;

    const savedStatus = sessionStorage.getItem("selected_status") || "Particulier";
    const savedService = sessionStorage.getItem("selected_service") || "Événements Privés (Anniversaire, Baptême, Baby Shower, Grossesse/Naissance)";

    fieldStatus.value = savedStatus;
    document.getElementById("fieldService").value = savedService;
    syncFormStatus(savedStatus);
    syncFormService(savedService);

    // Pré-remplissage si le client est connecté
    const client = getCurrentClient();
    const authBanner = document.getElementById("authPromptBanner");
    if (client) {
        if (authBanner) authBanner.style.display = "none";
        document.getElementById("fieldFullName").value = client.name || "";
        document.getElementById("fieldEmail").value = client.email || "";
        if (client.phone) document.getElementById("fieldPhone").value = client.phone;
    } else if (authBanner) {
        authBanner.style.display = "flex";
    }
}

function syncFormStatus(status) {
    const summaryStatus = document.getElementById("summaryStatus");
    const companyGroup = document.getElementById("companyFieldGroup");
    if (summaryStatus) summaryStatus.textContent = status;
    if (companyGroup) {
        companyGroup.style.display = status === "Professionnel" ? "flex" : "none";
    }
}

function syncFormService(service) {
    const summaryService = document.getElementById("summaryService");
    if (summaryService) summaryService.textContent = service;
}

function buildBookingPdf(data) {
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });

    // Bandeau supérieur Beige / Rose Poudré
    doc.setFillColor(246, 241, 234);
    doc.rect(0, 0, 210, 42, "F");

    doc.setFillColor(232, 199, 195);
    doc.rect(0, 42, 210, 3, "F");

    doc.setTextColor(74, 53, 45);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(20);
    doc.text("MAISON NACRE — PHOTO & VIDEO", 20, 22);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    doc.setTextColor(46, 56, 46);
    doc.text("Fiche de Demande de Prestation Client", 20, 31);
    doc.text(`Date d'emission : ${new Date().toLocaleDateString("fr-FR")}`, 145, 31);

    // Bloc Statut & Prestation
    let y = 58;
    doc.setFillColor(250, 247, 242);
    doc.roundedRect(18, y - 6, 174, 28, 3, 3, "F");

    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.setTextColor(74, 53, 45);
    doc.text("STATUT CLIENT :", 24, y + 3);
    doc.setFont("helvetica", "normal");
    doc.text(data.status.toUpperCase(), 65, y + 3);

    doc.setFont("helvetica", "bold");
    doc.text("PRESTATION :", 24, y + 13);
    doc.setFont("helvetica", "normal");
    const serviceLines = doc.splitTextToSize(data.service, 120);
    doc.text(serviceLines, 65, y + 13);

    // Informations du client
    y = 98;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(13);
    doc.setTextColor(74, 53, 45);
    doc.text("Coordonnees & Details du Projet", 20, y);
    doc.line(20, y + 3, 190, y + 3);

    y += 14;
    const rows = [
        ["Nom & Prenom :", data.fullName],
        ["Adresse E-mail :", data.email],
        ["Telephone :", data.phone],
        ["Date souhaitee :", data.date],
        ["Lieu :", data.location]
    ];

    if (data.status === "Professionnel" && data.company) {
        rows.push(["Activite / Reseaux :", data.company]);
    }

    doc.setFontSize(10.5);
    rows.forEach(([label, val]) => {
        doc.setFont("helvetica", "bold");
        doc.setTextColor(46, 56, 46);
        doc.text(label, 20, y);
        doc.setFont("helvetica", "normal");
        doc.text(String(val || "-"), 68, y);
        y += 9;
    });

    // Description du projet
    y += 6;
    doc.setFont("helvetica", "bold");
    doc.setTextColor(74, 53, 45);
    doc.text("Description & Attentes :", 20, y);
    y += 7;
    doc.setFont("helvetica", "normal");
    doc.setTextColor(46, 56, 46);
    const descLines = doc.splitTextToSize(data.details, 170);
    doc.text(descLines, 20, y);

    // Pied de page
    doc.setFontSize(9);
    doc.setTextColor(110, 95, 88);
    doc.text(`Document genere automatiquement et transmis a ${VENDOR_EMAIL}`, 20, 280);

    return doc;
}

async function trySendViaGoogleScript(payload) {
    if (!GOOGLE_SCRIPT_ENDPOINT) return { ok: false };
    try {
        // text/plain évite le preflight CORS OPTIONS non géré par Google Apps Script
        const response = await fetch(GOOGLE_SCRIPT_ENDPOINT, {
            method: "POST",
            headers: { "Content-Type": "text/plain;charset=utf-8" },
            body: JSON.stringify(payload)
        });
        if (!response.ok) return { ok: false };
        const data = await response.json().catch(() => null);
        return { ok: Boolean(data && data.success), method: "google_script" };
    } catch {
        return { ok: false };
    }
}

async function trySendViaPhp(bookingData, pdfFilename, pdfBase64) {
    try {
        const response = await fetch(BACKEND_MAIL_ENDPOINT, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                ...bookingData,
                pdfFilename,
                pdfBase64
            })
        });
        if (!response.ok) return { ok: false };
        const data = await response.json();
        return { ok: Boolean(data && data.success), method: "php" };
    } catch {
        return { ok: false };
    }
}

async function trySendViaFormSubmit(bookingData, pdfBlob, pdfFilename) {
    try {
        const formData = new FormData();
        formData.append("_subject", `Nouvelle demande [${bookingData.status}] - ${bookingData.fullName}`);
        formData.append("_replyto", bookingData.email);
        formData.append("_captcha", "false");
        formData.append("_template", "table");
        formData.append("Statut", bookingData.status);
        formData.append("Prestation", bookingData.service);
        formData.append("Nom complet", bookingData.fullName);
        formData.append("email", bookingData.email);
        formData.append("Telephone", bookingData.phone);
        formData.append("Date souhaitee", bookingData.date);
        formData.append("Lieu", bookingData.location);
        if (bookingData.company) {
            formData.append("Activite / Reseaux", bookingData.company);
        }
        formData.append("Details du projet", bookingData.details);
        formData.append("attachment", pdfBlob, pdfFilename);

        const response = await fetch(FORMSUBMIT_ENDPOINT, {
            method: "POST",
            headers: { Accept: "application/json" },
            body: formData
        });
        const result = await response.json().catch(() => null);
        const ok = response.ok && Boolean(result && (result.success === true || result.success === "true"));
        return { ok, method: "formsubmit", message: result && result.message ? result.message : "" };
    } catch {
        return { ok: false };
    }
}

function buildMailtoFallbackUrl(bookingData) {
    const subject = `Nouvelle demande [${bookingData.status}] - ${bookingData.fullName}`;
    const lines = [
        "Bonjour,",
        "",
        "Voici ma demande de prestation sur Maison Nacre (le fichier PDF récapitulatif est à joindre à cet e-mail) :",
        "",
        `Statut : ${bookingData.status}`,
        `Prestation : ${bookingData.service}`,
        `Nom & Prénom : ${bookingData.fullName}`,
        `E-mail : ${bookingData.email}`,
        `Téléphone : ${bookingData.phone}`,
        `Date souhaitée : ${bookingData.date}`,
        `Lieu : ${bookingData.location}`
    ];
    if (bookingData.company) {
        lines.push(`Activité / Réseaux : ${bookingData.company}`);
    }
    lines.push("", "Détails du projet :", bookingData.details);
    return `mailto:${VENDOR_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(lines.join("\n"))}`;
}

async function submitBookingForm(event) {
    event.preventDefault();

    const submitBtn = document.getElementById("submitBookingBtn");
    const originalLabel = submitBtn.textContent;
    submitBtn.disabled = true;
    submitBtn.textContent = "Génération du PDF et envoi en cours...";

    const bookingData = {
        status: document.getElementById("fieldStatus").value,
        service: document.getElementById("fieldService").value,
        fullName: document.getElementById("fieldFullName").value.trim(),
        email: document.getElementById("fieldEmail").value.trim(),
        phone: document.getElementById("fieldPhone").value.trim(),
        date: document.getElementById("fieldDate").value,
        company: document.getElementById("fieldCompany").value.trim(),
        location: document.getElementById("fieldLocation").value.trim(),
        details: document.getElementById("fieldDetails").value.trim(),
        recipientEmail: VENDOR_EMAIL
    };

    try {
        // 1. Génération du fichier PDF via jsPDF
        const pdfDoc = buildBookingPdf(bookingData);
        lastGeneratedPdfDoc = pdfDoc;
        const safeName = bookingData.fullName.replace(/[^a-zA-Z0-9]/g, "_") || "Client";
        lastPdfFilename = `Demande_${bookingData.status}_${safeName}.pdf`;

        const pdfBase64 = pdfDoc.output("datauristring").split(",")[1];
        const pdfBlob = pdfDoc.output("blob");

        const orderId = generateOrderRef();
        const isFileProtocol = window.location.protocol === "file:";
        let sendResult = { ok: false, method: isFileProtocol ? "file" : "none" };

        if (!isFileProtocol) {
            // 1. Priorité : envoi instantané Gmail + PDF via Google Apps Script (zéro activation)
            sendResult = await trySendViaGoogleScript({
                type: "booking",
                orderId,
                ...bookingData,
                pdfFilename: lastPdfFilename,
                pdfBase64
            });
            // 2. Fallback serveur PHP (si hébergé sur serveur PHP)
            if (!sendResult.ok) {
                sendResult = await trySendViaPhp(bookingData, lastPdfFilename, pdfBase64);
            }
            // 3. Fallback FormSubmit (si Apps Script non configuré et PHP absent)
            if (!sendResult.ok) {
                sendResult = await trySendViaFormSubmit(bookingData, pdfBlob, lastPdfFilename);
            }
        }

        // Enregistrement dans l'historique local de commandes du client
        recordClientOrder(bookingData, lastPdfFilename, sendResult, orderId);
        updateHeaderAuthUI();

        // 3. Affichage de l'écran de confirmation client avec statut réel d'envoi
        document.getElementById("bookingForm").style.display = "none";
        const authBanner = document.getElementById("authPromptBanner");
        if (authBanner) authBanner.style.display = "none";

        const confTitle = document.getElementById("confTitle");
        const confMessage = document.getElementById("confMessage");
        const confNotice = document.getElementById("confNotice");
        const confMailtoBtn = document.getElementById("confMailtoBtn");

        if (sendResult.ok) {
            if (confTitle) confTitle.textContent = "Demande transmise avec succès";
            if (confMessage) {
                confMessage.innerHTML = `Merci <strong>${escapeHtml(bookingData.fullName)}</strong> ! Votre fiche récapitulative PDF a été générée et envoyée à <strong>${VENDOR_EMAIL}</strong>. Je vous recontacte très rapidement.`;
            }
            if (confNotice) {
                if (sendResult.method === "formsubmit") {
                    confNotice.style.display = "block";
                    confNotice.textContent = `Note : lors de la toute première utilisation de ce formulaire, vérifiez la boîte ${VENDOR_EMAIL} (et les spams) pour cliquer sur le lien d'activation unique envoyé par FormSubmit.`;
                } else {
                    confNotice.style.display = "none";
                }
            }
            if (confMailtoBtn) confMailtoBtn.style.display = "none";
            showToast("Votre demande et le PDF ont bien été envoyés !");
        } else {
            // Téléchargement automatique du PDF pour ne rien perdre si l'envoi serveur est indisponible
            downloadGeneratedPdf();
            if (confTitle) confTitle.textContent = "PDF généré — Envoi e-mail à finaliser";
            if (confMessage) {
                confMessage.innerHTML = `Merci <strong>${escapeHtml(bookingData.fullName)}</strong> ! Votre fiche PDF (<strong>${escapeHtml(lastPdfFilename)}</strong>) a été téléchargée sur votre appareil.`;
            }
            if (confNotice) {
                confNotice.style.display = "block";
                confNotice.textContent = isFileProtocol
                    ? `Le site est ouvert en fichier local (file://) sans serveur web actif : l'envoi automatique ne peut pas partir directement. Cliquez sur « Envoyer par e-mail » ci-dessous et joignez le PDF téléchargé, ou ouvrez le site via un serveur web (http://localhost ou hébergement en ligne).`
                    : `L'envoi automatique vers le serveur a échoué pour le moment. Cliquez sur « Envoyer par e-mail » ci-dessous pour expédier la demande à ${VENDOR_EMAIL} avec votre PDF téléchargé.`;
            }
            if (confMailtoBtn) {
                confMailtoBtn.href = buildMailtoFallbackUrl(bookingData);
                confMailtoBtn.style.display = "inline-flex";
            }
            showToast("PDF téléchargé ! Finalisez l'envoi via votre messagerie.");
        }

        document.getElementById("confirmationState").style.display = "block";
    } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = originalLabel;
    }
}

function escapeHtml(str) {
    return String(str)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}

function downloadGeneratedPdf() {
    if (lastGeneratedPdfDoc) {
        lastGeneratedPdfDoc.save(lastPdfFilename);
    }
}

/* --------------------------------------------------------------------------
   4. ESPACE CLIENT : HISTORIQUE DES COMMANDES (commandes.html)
   -------------------------------------------------------------------------- */
const ORDERS_STORAGE_KEY = "maison_nacre_orders";

function normalizeEmail(email) {
    return String(email || "").trim().toLowerCase();
}

function getAllOrders() {
    try {
        const raw = localStorage.getItem(ORDERS_STORAGE_KEY);
        const parsed = raw ? JSON.parse(raw) : [];
        return Array.isArray(parsed) ? parsed : [];
    } catch {
        return [];
    }
}

function saveAllOrders(orders) {
    try {
        localStorage.setItem(ORDERS_STORAGE_KEY, JSON.stringify(orders));
    } catch {
        // Ignorer si le stockage local est indisponible ou plein
    }
}

function getClientOrders(email) {
    const normalized = normalizeEmail(email);
    if (!normalized) return [];
    return getAllOrders()
        .filter((order) => normalizeEmail(order.accountEmail || order.email) === normalized)
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
}

function generateOrderRef() {
    const year = new Date().getFullYear();
    const random = Math.floor(1000 + Math.random() * 9000);
    return `MN-${year}-${random}`;
}

function recordClientOrder(bookingData, pdfFilename, sendResult, orderId) {
    const activeClient = getCurrentClient();
    const orders = getAllOrders();
    const newOrder = {
        id: orderId || generateOrderRef(),
        createdAt: new Date().toISOString(),
        accountEmail: normalizeEmail(activeClient ? activeClient.email : bookingData.email),
        status: bookingData.status,
        service: bookingData.service,
        fullName: bookingData.fullName,
        email: bookingData.email,
        phone: bookingData.phone,
        date: bookingData.date,
        company: bookingData.company || "",
        location: bookingData.location,
        details: bookingData.details,
        pdfFilename,
        sendMethod: sendResult && sendResult.ok ? sendResult.method : "fallback",
        orderStatus: sendResult && sendResult.ok ? "sent" : "pending"
    };
    orders.unshift(newOrder);
    saveAllOrders(orders);
    return newOrder;
}

function formatFrenchDate(isoOrDate) {
    if (!isoOrDate) return "—";
    const isDateOnly = /^\d{4}-\d{2}-\d{2}$/.test(isoOrDate);
    const parsed = isDateOnly ? new Date(`${isoOrDate}T00:00:00`) : new Date(isoOrDate);
    if (Number.isNaN(parsed.getTime())) return String(isoOrDate);
    return parsed.toLocaleDateString("fr-FR", {
        day: "numeric",
        month: "long",
        year: "numeric"
    });
}

function clearPendingDelete() {
    pendingDeleteOrderId = null;
    if (pendingDeleteTimer) {
        clearTimeout(pendingDeleteTimer);
        pendingDeleteTimer = null;
    }
}

function filterOrders(filter) {
    currentOrdersFilter = filter;
    clearPendingDelete();
    document.querySelectorAll(".orders-filter-switcher .status-tab").forEach((btn) => {
        btn.classList.toggle("active", btn.dataset.filter === filter);
    });
    renderOrdersPage();
}

function renderOrdersPage() {
    const guestView = document.getElementById("ordersGuestView");
    const clientView = document.getElementById("ordersClientView");
    const listContainer = document.getElementById("ordersList");
    const emptyState = document.getElementById("ordersEmptyState");
    if (!guestView || !clientView || !listContainer || !emptyState) return;

    const client = getCurrentClient();
    if (!client) {
        guestView.style.display = "block";
        clientView.style.display = "none";
        return;
    }

    guestView.style.display = "none";
    clientView.style.display = "block";

    const emailEl = document.getElementById("ordersClientEmail");
    if (emailEl) emailEl.textContent = client.email;

    const allClientOrders = getClientOrders(client.email);
    const sentCount = allClientOrders.filter((o) => o.orderStatus === "sent").length;
    const pendingCount = allClientOrders.filter((o) => o.orderStatus !== "sent").length;

    const totalEl = document.getElementById("ordersTotalCount");
    const sentEl = document.getElementById("ordersSentCount");
    const pendingEl = document.getElementById("ordersPendingCount");
    if (totalEl) totalEl.textContent = String(allClientOrders.length);
    if (sentEl) sentEl.textContent = String(sentCount);
    if (pendingEl) pendingEl.textContent = String(pendingCount);

    document.querySelectorAll(".orders-filter-switcher .status-tab").forEach((btn) => {
        btn.classList.toggle("active", btn.dataset.filter === currentOrdersFilter);
    });

    const filteredOrders = currentOrdersFilter === "all"
        ? allClientOrders
        : allClientOrders.filter((order) => order.status === currentOrdersFilter);

    if (filteredOrders.length === 0) {
        listContainer.innerHTML = "";
        emptyState.style.display = "block";
        const emptyTitle = document.getElementById("ordersEmptyTitle");
        const emptyDesc = document.getElementById("ordersEmptyDesc");
        if (allClientOrders.length > 0) {
            if (emptyTitle) emptyTitle.textContent = `Aucune commande « ${currentOrdersFilter} »`;
            if (emptyDesc) emptyDesc.textContent = "Essayez un autre filtre ou créez une nouvelle demande pour ce profil.";
        } else {
            if (emptyTitle) emptyTitle.textContent = "Vous n'avez pas encore de demande enregistrée";
            if (emptyDesc) emptyDesc.textContent = "Choisissez une prestation et envoyez votre premier formulaire : votre dossier apparaîtra automatiquement ici avec son récapitulatif PDF.";
        }
        return;
    }

    emptyState.style.display = "none";
    listContainer.innerHTML = filteredOrders.map((order) => {
        const isSent = order.orderStatus === "sent";
        const statusBadgeClass = isSent ? "is-sent" : "is-pending";
        const statusLabel = isSent ? "Transmise" : "À finaliser";
        const safeId = escapeHtml(order.id);
        const mailtoBtn = !isSent
            ? `<a href="${escapeHtml(buildMailtoFallbackUrl(order))}" class="btn btn-powder btn-sm">Envoyer par e-mail</a>`
            : "";
        const companyItem = order.status === "Professionnel" && order.company
            ? `
                <div class="order-meta-item">
                    <span class="order-meta-label">Activité / Réseaux</span>
                    <span class="order-meta-value">${escapeHtml(order.company)}</span>
                </div>
            `
            : "";
        const isConfirmingDelete = pendingDeleteOrderId === order.id;

        return `
            <article class="order-card" data-order-id="${safeId}">
                <div class="order-card-top">
                    <div class="order-ref-group">
                        <span class="order-ref">Réf. ${safeId}</span>
                        <span class="order-created-at">Demande enregistrée le ${escapeHtml(formatFrenchDate(order.createdAt))}</span>
                    </div>
                    <div class="order-badges">
                        <span class="service-badge">${escapeHtml(order.status)}</span>
                        <span class="order-status-badge ${statusBadgeClass}">${statusLabel}</span>
                    </div>
                </div>

                <h2 class="order-card-title">${escapeHtml(order.service)}</h2>

                <div class="order-meta-grid">
                    <div class="order-meta-item">
                        <span class="order-meta-label">Date souhaitée</span>
                        <span class="order-meta-value">${escapeHtml(formatFrenchDate(order.date))}</span>
                    </div>
                    <div class="order-meta-item">
                        <span class="order-meta-label">Lieu</span>
                        <span class="order-meta-value">${escapeHtml(order.location || "—")}</span>
                    </div>
                    <div class="order-meta-item">
                        <span class="order-meta-label">Téléphone</span>
                        <span class="order-meta-value">${escapeHtml(order.phone || "—")}</span>
                    </div>
                    <div class="order-meta-item">
                        <span class="order-meta-label">E-mail de contact</span>
                        <span class="order-meta-value">${escapeHtml(order.email || "—")}</span>
                    </div>
                    ${companyItem}
                </div>

                ${order.details ? `
                    <div class="order-details-box">
                        <span class="order-meta-label">Détails du projet</span>
                        <p>${escapeHtml(order.details)}</p>
                    </div>
                ` : ""}

                <div class="order-card-actions">
                    <div class="order-actions-primary">
                        <button type="button" class="btn btn-primary btn-sm" onclick="downloadOrderPdf('${safeId}')">
                            Télécharger le PDF
                        </button>
                        ${mailtoBtn}
                    </div>
                    <button type="button" class="btn btn-outline btn-sm btn-order-delete${isConfirmingDelete ? " is-confirming" : ""}" onclick="deleteClientOrder('${safeId}')">
                        ${isConfirmingDelete ? "Confirmer la suppression" : "Supprimer"}
                    </button>
                </div>
            </article>
        `;
    }).join("");
}

function downloadOrderPdf(orderId) {
    const client = getCurrentClient();
    if (!client) return;
    const order = getClientOrders(client.email).find((o) => o.id === orderId);
    if (!order) {
        showToast("Impossible de retrouver cette commande.");
        return;
    }
    if (!window.jspdf || !window.jspdf.jsPDF) {
        showToast("Le générateur PDF est en cours de chargement, réessayez.");
        return;
    }
    const pdfDoc = buildBookingPdf(order);
    const filename = order.pdfFilename || `Demande_${order.status}_${order.id}.pdf`;
    pdfDoc.save(filename);
    showToast("Récapitulatif PDF téléchargé.");
}

function deleteClientOrder(orderId) {
    const client = getCurrentClient();
    if (!client) return;

    if (pendingDeleteOrderId !== orderId) {
        clearPendingDelete();
        pendingDeleteOrderId = orderId;
        renderOrdersPage();
        pendingDeleteTimer = setTimeout(() => {
            pendingDeleteOrderId = null;
            renderOrdersPage();
        }, 4500);
        return;
    }

    clearPendingDelete();
    const accountEmail = normalizeEmail(client.email);
    const remaining = getAllOrders().filter(
        (order) => !(order.id === orderId && normalizeEmail(order.accountEmail || order.email) === accountEmail)
    );
    saveAllOrders(remaining);
    updateHeaderAuthUI();
    renderOrdersPage();
    showToast("Commande supprimée de votre historique.");
}

/* --------------------------------------------------------------------------
   5. PAGE CONTACT : PRÉ-REMPLISSAGE & ENVOI DIRECT
   -------------------------------------------------------------------------- */
function initContactPageData() {
    const contactName = document.getElementById("contactName");
    if (!contactName) return;

    const client = getCurrentClient();
    if (client) {
        if (!contactName.value) contactName.value = client.name || "";
        const contactEmail = document.getElementById("contactEmail");
        const contactPhone = document.getElementById("contactPhone");
        if (contactEmail && !contactEmail.value) contactEmail.value = client.email || "";
        if (contactPhone && !contactPhone.value && client.phone) contactPhone.value = client.phone;
    }
}

async function submitContactForm(event) {
    event.preventDefault();

    const submitBtn = document.getElementById("submitContactBtn");
    const originalLabel = submitBtn.textContent;
    submitBtn.disabled = true;
    submitBtn.textContent = "Envoi du message en cours...";

    const contactData = {
        name: document.getElementById("contactName").value.trim(),
        email: document.getElementById("contactEmail").value.trim(),
        phone: document.getElementById("contactPhone").value.trim(),
        subject: document.getElementById("contactSubject").value,
        message: document.getElementById("contactMessage").value.trim()
    };

    try {
        const isFileProtocol = window.location.protocol === "file:";
        let sent = false;

        if (!isFileProtocol) {
            // 1. Priorité : envoi instantané Gmail via Google Apps Script (zéro activation)
            const gsResult = await trySendViaGoogleScript({
                type: "contact",
                ...contactData
            });
            sent = gsResult.ok;

            // 2. Fallback FormSubmit si Apps Script non configuré ou indisponible
            if (!sent) {
                try {
                    const response = await fetch(`https://formsubmit.co/ajax/${VENDOR_EMAIL}`, {
                        method: "POST",
                        headers: {
                            "Content-Type": "application/json",
                            Accept: "application/json"
                        },
                        body: JSON.stringify({
                            _subject: `[Contact Maison Nacre] ${contactData.subject} — ${contactData.name}`,
                            _replyto: contactData.email,
                            _captcha: "false",
                            _template: "table",
                            Nom: contactData.name,
                            email: contactData.email,
                            Telephone: contactData.phone || "Non renseigné",
                            Objet: contactData.subject,
                            Message: contactData.message
                        })
                    });
                    const result = await response.json().catch(() => null);
                    sent = response.ok && Boolean(result && (result.success === true || result.success === "true"));
                } catch {
                    sent = false;
                }
            }
        }

        document.getElementById("contactForm").style.display = "none";

        const confTitle = document.getElementById("contactConfTitle");
        const confMessage = document.getElementById("contactConfMessage");
        const confNotice = document.getElementById("contactConfNotice");
        const confMailtoBtn = document.getElementById("contactConfMailtoBtn");

        if (sent) {
            if (confTitle) confTitle.textContent = "Message envoyé avec succès";
            if (confMessage) {
                confMessage.innerHTML = `Merci <strong>${escapeHtml(contactData.name)}</strong> ! Votre message a bien été transmis à <strong>${VENDOR_EMAIL}</strong>. Nous vous répondrons sous 24 à 48h.`;
            }
            if (confNotice) confNotice.style.display = "none";
            if (confMailtoBtn) confMailtoBtn.style.display = "none";
            showToast("Votre message a bien été envoyé !");
        } else {
            const mailBody = [
                `Nom : ${contactData.name}`,
                `E-mail : ${contactData.email}`,
                `Téléphone : ${contactData.phone || "Non renseigné"}`,
                `Objet : ${contactData.subject}`,
                "",
                contactData.message
            ].join("\n");
            const mailtoUrl = `mailto:${VENDOR_EMAIL}?subject=${encodeURIComponent(`[Contact] ${contactData.subject} — ${contactData.name}`)}&body=${encodeURIComponent(mailBody)}`;

            if (confTitle) confTitle.textContent = "Finaliser l'envoi par e-mail";
            if (confMessage) {
                confMessage.innerHTML = `Merci <strong>${escapeHtml(contactData.name)}</strong> ! Cliquez ci-dessous pour envoyer directement votre message depuis votre messagerie vers <strong>${VENDOR_EMAIL}</strong>.`;
            }
            if (confNotice) {
                confNotice.style.display = "block";
                confNotice.textContent = isFileProtocol
                    ? "En ouverture locale (file://), l'envoi automatique est désactivé : utilisez le bouton ci-dessous ou ouvrez le site sur http://localhost:5500."
                    : "La passerelle d'envoi n'a pas répondu pour le moment : vous pouvez envoyer votre message immédiatement via votre messagerie.";
            }
            if (confMailtoBtn) {
                confMailtoBtn.href = mailtoUrl;
                confMailtoBtn.style.display = "inline-flex";
            }
            showToast("Message prêt à être expédié via votre messagerie.");
        }

        document.getElementById("contactConfirmationState").style.display = "block";
    } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = originalLabel;
    }
}

/* --------------------------------------------------------------------------
   4. CARROUSEL PORTFOLIO (ACCUEIL — DÉFILEMENT AUTO EN BOUCLE INFINIE)
   -------------------------------------------------------------------------- */
let portfolioCarouselController = null;

function initPortfolioCarousel() {
    const track = document.getElementById("portfolioTrack");
    if (!track) return;

    const prevBtn = document.getElementById("portfolioPrevBtn");
    const nextBtn = document.getElementById("portfolioNextBtn");
    const wrap = track.closest(".portfolio-carousel-wrap") || track;
    const prefersReducedMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (prefersReducedMotion) {
        const updateButtons = () => {
            if (!prevBtn || !nextBtn) return;
            const maxScroll = track.scrollWidth - track.clientWidth;
            prevBtn.disabled = track.scrollLeft <= 4;
            nextBtn.disabled = track.scrollLeft >= maxScroll - 4;
        };
        track.addEventListener("scroll", updateButtons, { passive: true });
        window.addEventListener("resize", updateButtons);
        updateButtons();
        portfolioCarouselController = {
            step(direction) {
                const firstCard = track.querySelector(".portfolio-item");
                const step = firstCard ? firstCard.getBoundingClientRect().width + 20 : track.clientWidth * 0.8;
                track.scrollBy({ left: direction * step, behavior: "smooth" });
            }
        };
        return;
    }

    // Duplication des cartes originales pour une boucle infinie sans coupure
    const originalItems = Array.from(track.querySelectorAll(".portfolio-item:not([data-clone])"));
    if (originalItems.length === 0) return;

    const firstOriginal = originalItems[0];
    originalItems.forEach((item) => {
        const clone = item.cloneNode(true);
        clone.setAttribute("aria-hidden", "true");
        clone.dataset.clone = "true";
        const cloneImg = clone.querySelector("img");
        if (cloneImg) cloneImg.alt = "";
        track.appendChild(clone);
    });
    const firstClone = track.querySelector('.portfolio-item[data-clone="true"]');

    // Activer le mode boucle fluide (sans scroll-snap ni transition CSS concurrente)
    track.classList.add("auto-loop");
    if (prevBtn) prevBtn.disabled = false;
    if (nextBtn) nextBtn.disabled = false;

    const getGap = () => {
        const gap = parseFloat(getComputedStyle(track).columnGap || getComputedStyle(track).gap);
        return Number.isFinite(gap) ? gap : 20;
    };

    const getLoopWidth = () => {
        if (!firstClone) return 0;
        return firstClone.getBoundingClientRect().left - firstOriginal.getBoundingClientRect().left;
    };

    let autoScrollPos = track.scrollLeft;
    let lastTimestamp = null;
    let isHovered = false;
    let isTouching = false;
    let isFocused = false;
    let manualPauseUntil = 0;
    const SPEED_PX_PER_SEC = 52;

    const isPaused = () => (
        document.hidden ||
        isHovered ||
        isTouching ||
        isFocused ||
        performance.now() < manualPauseUntil
    );

    const tick = (timestamp) => {
        if (lastTimestamp === null) {
            lastTimestamp = timestamp;
        }
        const dt = Math.min((timestamp - lastTimestamp) / 1000, 0.1);
        lastTimestamp = timestamp;

        if (!isPaused()) {
            const loopWidth = getLoopWidth();
            if (loopWidth > 0) {
                autoScrollPos += SPEED_PX_PER_SEC * dt;
                if (autoScrollPos >= loopWidth) {
                    autoScrollPos -= loopWidth;
                } else if (autoScrollPos < 0) {
                    autoScrollPos += loopWidth;
                }
                track.scrollLeft = autoScrollPos;
            }
        } else {
            autoScrollPos = track.scrollLeft;
        }

        requestAnimationFrame(tick);
    };

    wrap.addEventListener("mouseenter", () => {
        isHovered = true;
    });
    wrap.addEventListener("mouseleave", () => {
        isHovered = false;
        autoScrollPos = track.scrollLeft;
        lastTimestamp = null;
    });

    wrap.addEventListener("focusin", (event) => {
        if (event.target && event.target.matches && event.target.matches(":focus-visible")) {
            isFocused = true;
        }
    });
    wrap.addEventListener("focusout", () => {
        isFocused = false;
        autoScrollPos = track.scrollLeft;
        lastTimestamp = null;
    });

    track.addEventListener("touchstart", () => {
        isTouching = true;
    }, { passive: true });
    const endTouch = () => {
        isTouching = false;
        manualPauseUntil = performance.now() + 1800;
        autoScrollPos = track.scrollLeft;
        lastTimestamp = null;
    };
    track.addEventListener("touchend", endTouch, { passive: true });
    track.addEventListener("touchcancel", endTouch, { passive: true });

    window.addEventListener("resize", () => {
        const loopWidth = getLoopWidth();
        if (loopWidth > 0 && track.scrollLeft >= loopWidth) {
            track.scrollLeft %= loopWidth;
        }
        autoScrollPos = track.scrollLeft;
    });

    portfolioCarouselController = {
        step(direction) {
            const loopWidth = getLoopWidth();
            const stepSize = firstOriginal.getBoundingClientRect().width + getGap();
            manualPauseUntil = performance.now() + 2500;
            lastTimestamp = null;

            if (loopWidth > 0) {
                if (direction < 0 && track.scrollLeft < stepSize) {
                    track.scrollLeft += loopWidth;
                } else if (direction > 0 && track.scrollLeft >= loopWidth) {
                    track.scrollLeft -= loopWidth;
                }
            }

            requestAnimationFrame(() => {
                track.scrollBy({ left: direction * stepSize, behavior: "smooth" });
            });
        }
    };

    requestAnimationFrame(tick);
}

function scrollPortfolio(direction) {
    if (portfolioCarouselController) {
        portfolioCarouselController.step(direction);
        return;
    }

    const track = document.getElementById("portfolioTrack");
    if (!track) return;

    const firstCard = track.querySelector(".portfolio-item");
    const step = firstCard ? firstCard.getBoundingClientRect().width + 20 : track.clientWidth * 0.8;
    track.scrollBy({ left: direction * step, behavior: "smooth" });
}

/* --------------------------------------------------------------------------
   4. UTILITAIRES UI (FAQ & TOAST)
   -------------------------------------------------------------------------- */
function toggleFaq(button) {
    const item = button.parentElement;
    item.classList.toggle("open");
}

function showToast(message) {
    const toast = document.getElementById("toast");
    if (!toast) return;
    toast.textContent = message;
    toast.classList.add("show");
    setTimeout(() => {
        toast.classList.remove("show");
    }, 4000);
}
