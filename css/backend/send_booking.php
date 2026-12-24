<?php
/**
 * Script serveur prêt à l'emploi pour recevoir le formulaire client
 * et envoyer le fichier PDF en pièce jointe à : delannoyfrankreich1914@gmail.com
 */

header("Content-Type: application/json; charset=UTF-8");

if ($_SERVER["REQUEST_METHOD"] !== "POST") {
    http_response_code(405);
    echo json_encode(["success" => false, "message" => "Méthode non autorisée"]);
    exit;
}

$rawInput = file_get_contents("php://input");
$data = json_decode($rawInput, true);

if (!$data || empty($data["email"]) || empty($data["fullName"])) {
    http_response_code(400);
    echo json_encode(["success" => false, "message" => "Données incomplètes"]);
    exit;
}

$to = "delannoyfrankreich1914@gmail.com";
$status = htmlspecialchars($data["status"] ?? "Non précisé");
$service = htmlspecialchars($data["service"] ?? "Non précisé");
$fullName = trim(str_replace(["\r", "\n"], " ", $data["fullName"]));
$clientEmail = filter_var(trim($data["email"]), FILTER_SANITIZE_EMAIL);

if (!filter_var($clientEmail, FILTER_VALIDATE_EMAIL)) {
    http_response_code(400);
    echo json_encode(["success" => false, "message" => "Adresse e-mail client invalide"]);
    exit;
}

$phone = htmlspecialchars($data["phone"] ?? "");
$date = htmlspecialchars($data["date"] ?? "");
$location = htmlspecialchars($data["location"] ?? "");
$company = htmlspecialchars($data["company"] ?? "");
$details = htmlspecialchars($data["details"] ?? "");

$pdfFilename = preg_replace('/[^a-zA-Z0-9_.-]/', '_', $data["pdfFilename"] ?? "Demande_Client.pdf");
$pdfBase64 = $data["pdfBase64"] ?? "";

$subject = "=?UTF-8?B?" . base64_encode("Nouvelle demande [$status] - $fullName") . "?=";
$boundary = md5(uniqid((string) time(), true));
$eol = "\r\n";
$host = $_SERVER['HTTP_HOST'] ?? 'maison-nacre.fr';
$host = preg_replace('/[^a-zA-Z0-9.-]/', '', explode(':', $host)[0]) ?: 'maison-nacre.fr';

// En-têtes MIME avec pièce jointe PDF et Reply-To vers le client
$headers = "From: Maison Nacre <ne-pas-repondre@$host>$eol";
$headers .= "Reply-To: " . htmlspecialchars($fullName) . " <$clientEmail>$eol";
$headers .= "MIME-Version: 1.0$eol";
$headers .= "Content-Type: multipart/mixed; boundary=\"$boundary\"$eol";

// Corps du message texte
$message = "--$boundary$eol";
$message .= "Content-Type: text/plain; charset=UTF-8$eol";
$message .= "Content-Transfer-Encoding: 8bit$eol$eol";
$message .= "Nouvelle demande de prestation reçue sur le site Maison Nacre :$eol$eol";
$message .= "Statut : $status$eol";
$message .= "Prestation : $service$eol";
$message .= "Client : $fullName$eol";
$message .= "E-mail (pour répondre) : $clientEmail$eol";
$message .= "Téléphone : $phone$eol";
$message .= "Date souhaitée : $date$eol";
$message .= "Lieu : $location$eol";
if (!empty($company)) {
    $message .= "Activité / Réseaux : $company$eol";
}
$message .= "{$eol}Détails du projet :$eol$details$eol$eol";
$message .= "Vous trouverez la fiche récapitulative complète au format PDF en pièce jointe.$eol$eol";

// Pièce jointe PDF
if (!empty($pdfBase64)) {
    $message .= "--$boundary$eol";
    $message .= "Content-Type: application/pdf; name=\"$pdfFilename\"$eol";
    $message .= "Content-Transfer-Encoding: base64$eol";
    $message .= "Content-Disposition: attachment; filename=\"$pdfFilename\"$eol$eol";
    $message .= chunk_split($pdfBase64) . $eol;
}

$message .= "--$boundary--$eol";

$sent = @mail($to, $subject, $message, $headers);

if ($sent) {
    echo json_encode(["success" => true, "message" => "E-mail et PDF envoyés avec succès."]);
} else {
    http_response_code(500);
    echo json_encode(["success" => false, "message" => "Erreur lors de l'envoi serveur."]);
}
?>
