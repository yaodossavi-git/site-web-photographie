/**
 * MAISON NACRE — ENVOI INSTANTANÉ DES E-MAILS & PDF VIA GMAIL (GOOGLE APPS SCRIPT)
 *
 * Avantages :
 * - 100 % gratuit, sans serveur à louer, compatible GitHub Pages / Netlify / Vercel / localhost.
 * - Zéro activation FormSubmit à refaire.
 * - Réception instantanée dans Gmail AVEC la vraie pièce jointe PDF.
 * - Réponse directe au client grâce à replyTo.
 *
 * Installation (une seule fois, ~2 minutes) :
 * 1. Connectez-vous avec le compte delannoyfrankreich1914@gmail.com sur https://script.google.com/
 * 2. Cliquez sur "Nouveau projet" et collez tout le contenu de ce fichier dans Code.gs.
 * 3. Cliquez sur "Déployer" > "Nouveau déploiement" > type "Application Web" :
 *    - Exécuter en tant que : Moi (delannoyfrankreich1914@gmail.com)
 *    - Qui a accès : Tout le monde
 * 4. Autorisez l'accès à Gmail lorsque Google le demande, puis copiez l'URL "/exec" obtenue.
 * 5. Collez cette URL dans js/app.js dans la constante :
 *    const GOOGLE_SCRIPT_ENDPOINT = "https://script.google.com/macros/s/....../exec";
 */

const ADMIN_EMAIL = "delannoyfrankreich1914@gmail.com";
const MAX_PDF_BASE64_LENGTH = 7 * 1024 * 1024; // ~5 Mo max pour éviter tout abus

function doPost(e) {
  try {
    if (!e || !e.postData || !e.postData.contents) {
      return jsonResponse({ success: false, message: "Requête vide." });
    }

    const data = JSON.parse(e.postData.contents);
    const type = String(data.type || "booking").toLowerCase();

    if (type === "contact") {
      return handleContact(data);
    }
    return handleBooking(data);
  } catch (err) {
    return jsonResponse({
      success: false,
      message: "Erreur serveur : " + String(err && err.message ? err.message : err)
    });
  }
}

function handleBooking(data) {
  const fullName = cleanLine(data.fullName);
  const clientEmail = cleanLine(data.email);
  if (!fullName || !isValidEmail(clientEmail)) {
    return jsonResponse({ success: false, message: "Nom ou e-mail invalide." });
  }

  const orderId = cleanLine(data.orderId) || "Nouvelle demande";
  const status = cleanLine(data.status) || "Non précisé";
  const service = cleanLine(data.service) || "Non précisé";
  const phone = cleanLine(data.phone) || "Non renseigné";
  const date = cleanLine(data.date) || "Non précisée";
  const location = cleanLine(data.location) || "Non précisé";
  const company = cleanLine(data.company);
  const details = String(data.details || "").trim();

  const subject = "[Maison Nacre] " + orderId + " — " + status + " — " + fullName;

  const plainLines = [
    "Nouvelle commande reçue sur le site Maison Nacre :",
    "",
    "Référence : " + orderId,
    "Statut : " + status,
    "Prestation : " + service,
    "Client : " + fullName,
    "E-mail : " + clientEmail,
    "Téléphone : " + phone,
    "Date souhaitée : " + date,
    "Lieu : " + location
  ];
  if (company) {
    plainLines.push("Activité / Réseaux : " + company);
  }
  plainLines.push("", "Détails du projet :", details || "-", "", "La fiche récapitulative PDF est jointe à cet e-mail.");

  const htmlRows = [
    row("Référence", orderId),
    row("Statut", status),
    row("Prestation", service),
    row("Client", fullName),
    row("E-mail", clientEmail),
    row("Téléphone", phone),
    row("Date souhaitée", date),
    row("Lieu", location)
  ];
  if (company) {
    htmlRows.push(row("Activité / Réseaux", company));
  }

  const htmlBody = buildEmailLayout(
    "Nouvelle demande de prestation",
    htmlRows.join(""),
    "Détails du projet",
    details || "—"
  );

  const options = {
    name: "Maison Nacre — Site Web",
    replyTo: clientEmail,
    htmlBody: htmlBody
  };

  // Pièce jointe PDF si fournie
  const pdfBase64 = String(data.pdfBase64 || "");
  if (pdfBase64 && pdfBase64.length <= MAX_PDF_BASE64_LENGTH) {
    const safeFilename = String(data.pdfFilename || "Demande_Maison_Nacre.pdf")
      .replace(/[^a-zA-Z0-9_.-]/g, "_");
    const pdfBytes = Utilities.base64Decode(pdfBase64);
    const pdfBlob = Utilities.newBlob(pdfBytes, "application/pdf", safeFilename);
    options.attachments = [pdfBlob];
  }

  GmailApp.sendEmail(ADMIN_EMAIL, subject, plainLines.join("\n"), options);
  return jsonResponse({ success: true, message: "Commande et PDF envoyés." });
}

function handleContact(data) {
  const name = cleanLine(data.name);
  const clientEmail = cleanLine(data.email);
  const message = String(data.message || "").trim();
  if (!name || !isValidEmail(clientEmail) || !message) {
    return jsonResponse({ success: false, message: "Données de contact incomplètes." });
  }

  const phone = cleanLine(data.phone) || "Non renseigné";
  const contactSubject = cleanLine(data.subject) || "Message depuis le site";
  const subject = "[Contact Maison Nacre] " + contactSubject + " — " + name;

  const plainBody = [
    "Nouveau message depuis la page Contact Maison Nacre :",
    "",
    "Nom : " + name,
    "E-mail : " + clientEmail,
    "Téléphone : " + phone,
    "Objet : " + contactSubject,
    "",
    "Message :",
    message
  ].join("\n");

  const htmlRows = [
    row("Nom", name),
    row("E-mail", clientEmail),
    row("Téléphone", phone),
    row("Objet", contactSubject)
  ].join("");

  const htmlBody = buildEmailLayout("Nouveau message de contact", htmlRows, "Message", message);

  GmailApp.sendEmail(ADMIN_EMAIL, subject, plainBody, {
    name: "Maison Nacre — Site Web",
    replyTo: clientEmail,
    htmlBody: htmlBody
  });

  return jsonResponse({ success: true, message: "Message envoyé." });
}

function buildEmailLayout(title, rowsHtml, textLabel, textContent) {
  return (
    '<div style="font-family:Arial,sans-serif;max-width:620px;margin:0 auto;background:#F6F1EA;border:1px solid #E2D5C7;border-radius:12px;overflow:hidden;">' +
      '<div style="background:#2E382E;color:#F6F1EA;padding:20px 24px;">' +
        '<div style="font-size:11px;letter-spacing:0.14em;text-transform:uppercase;color:#E8C7C3;">Maison Nacre — Photo &amp; Vidéo</div>' +
        '<h2 style="margin:6px 0 0;font-size:20px;color:#FFFFFF;">' + escapeHtml(title) + '</h2>' +
      '</div>' +
      '<div style="padding:24px;">' +
        '<table style="width:100%;border-collapse:collapse;background:#FAF7F2;border-radius:8px;overflow:hidden;">' +
          rowsHtml +
        '</table>' +
        '<div style="margin-top:18px;padding:16px;background:#FAF7F2;border-left:3px solid #E8C7C3;border-radius:4px;">' +
          '<div style="font-size:11px;text-transform:uppercase;letter-spacing:0.1em;color:#6D5349;font-weight:bold;margin-bottom:6px;">' +
            escapeHtml(textLabel) +
          '</div>' +
          '<div style="font-size:14px;color:#2E382E;line-height:1.6;white-space:pre-wrap;">' +
            escapeHtml(textContent) +
          '</div>' +
        '</div>' +
        '<p style="margin:18px 0 0;font-size:12px;color:#6D5349;">Répondez directement à cet e-mail pour contacter le client.</p>' +
      '</div>' +
    '</div>'
  );
}

function row(label, value) {
  return (
    '<tr>' +
      '<td style="padding:10px 14px;border-bottom:1px solid rgba(74,53,45,0.12);font-size:12px;font-weight:bold;color:#4A352D;width:36%;">' +
        escapeHtml(label) +
      '</td>' +
      '<td style="padding:10px 14px;border-bottom:1px solid rgba(74,53,45,0.12);font-size:14px;color:#2E382E;">' +
        escapeHtml(value) +
      '</td>' +
    '</tr>'
  );
}

function cleanLine(val) {
  return String(val || "").replace(/[\r\n]+/g, " ").trim();
}

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function escapeHtml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function jsonResponse(payload) {
  return ContentService
    .createTextOutput(JSON.stringify(payload))
    .setMimeType(ContentService.MimeType.JSON);
}
