const htmlEntities: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (character) => htmlEntities[character]);
}

export function renderNotificationEmail({
  title,
  message,
  url,
  label,
  action,
}: {
  title: string;
  message: string;
  url: URL;
  label: string;
  action: string;
}) {
  const body = escapeHtml(message).replace(/\r\n|\r|\n/g, "<br>");
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escapeHtml(title)} | Tas Made</title>
</head>
<body style="margin:0;padding:0;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#f6eff5;font-family:Arial,sans-serif;color:#64364f;">
    <tr><td align="center" style="padding:30px 12px;">
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:520px;">
        <tr><td align="center" style="background-color:#cdaecc;padding:24px 16px;border-radius:6px;">
          <p style="font-family:Georgia,serif;font-size:34px;font-weight:normal;letter-spacing:-1.5px;color:#30202e;margin:0;">Tas Made</p>
        </td></tr>
        <tr><td style="padding:28px 0;">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#e7d9ed;">
            <tr><td style="padding:8px;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#efdae3;">
                <tr><td style="padding:6px;">
                  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" bgcolor="#fffbef" style="background-color:#fffbef;border:1px solid #e3d9ca;background-image:linear-gradient(#dce5e6 1px,transparent 1px),linear-gradient(90deg,#dce5e6 1px,transparent 1px);background-size:18px 18px;">
                    <tr><td align="center" style="padding:36px 22px;border-left:2px solid #e2b8c8;">
                      <p style="font-size:10px;letter-spacing:2px;color:#79536b;margin:0 0 16px;text-transform:uppercase;">${escapeHtml(label)}</p>
                      <h1 style="font-family:Georgia,serif;font-size:32px;font-weight:normal;letter-spacing:-1px;color:#64364f;margin:0 0 24px;overflow-wrap:anywhere;">${escapeHtml(title)}</h1>
                      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#eee2f0;border:1px solid #d9c4dd;border-radius:12px;">
                        <tr><td align="center" style="padding:24px 10px;font-size:15px;line-height:1.7;color:#64364f;overflow-wrap:anywhere;">${body}</td></tr>
                      </table>
                      <table role="presentation" cellspacing="0" cellpadding="0" border="0" style="margin:24px auto 0;">
                        <tr><td align="center" style="background-color:#64364f;border-radius:8px;">
                          <a href="${escapeHtml(url.href)}" style="display:inline-block;padding:12px 20px;border:1px solid #64364f;border-radius:8px;color:#ffffff;font-size:14px;font-weight:bold;line-height:20px;text-decoration:none;">${escapeHtml(action)}</a>
                        </td></tr>
                      </table>
                    </td></tr>
                  </table>
                </td></tr>
              </table>
            </td></tr>
          </table>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
}
