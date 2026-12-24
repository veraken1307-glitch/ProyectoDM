"""
Servicio de correo.

En LOCAL_MODE (por defecto) NO se envía ningún correo ni se sale a internet:
el mensaje se imprime en la consola del backend (ahí verás los códigos).
Si pones LOCAL_MODE=False y una BREVO_API_KEY, envía por Brevo.
"""
import re
import urllib.request
import urllib.error
import json
import os
from ..core.config import settings


def _print_local(to: str, subject: str, html_body: str) -> None:
    text = re.sub(r"<[^>]+>", " ", html_body)
    text = re.sub(r"\s+", " ", text).strip()
    print("\n" + "=" * 60)
    print(f"[CORREO LOCAL] Para: {to}")
    print(f"Asunto: {subject}")
    print(text)
    print("=" * 60 + "\n")


def _send_email(to: str, subject: str, html_body: str) -> None:
    resend_key = os.getenv("RESEND_API_KEY", "")
    brevo_key = os.getenv("BREVO_API_KEY", "")
    if settings.LOCAL_MODE or (not resend_key and not brevo_key):
        _print_local(to, subject, html_body)
        return

    if resend_key:
        payload = json.dumps({
            "from": f"{settings.APP_NAME} <{settings.EMAIL_FROM}>",
            "to": [to],
            "subject": subject,
            "html": html_body,
        }).encode("utf-8")
        req = urllib.request.Request(
            "https://api.resend.com/emails",
            data=payload,
            headers={
                "Authorization": f"Bearer {resend_key}",
                "Content-Type": "application/json",
            },
            method="POST",
        )
        provider = "Resend"
    else:
        payload = json.dumps({
            "sender": {"name": settings.APP_NAME, "email": settings.EMAIL_FROM},
            "to": [{"email": to}],
            "subject": subject,
            "htmlContent": html_body,
        }).encode("utf-8")
        req = urllib.request.Request(
            "https://api.brevo.com/v3/smtp/email",
            data=payload,
            headers={
                "api-key": brevo_key,
                "Content-Type": "application/json",
                "Accept": "application/json",
            },
            method="POST",
        )
        provider = "Brevo"

    try:
        with urllib.request.urlopen(req, timeout=10) as resp:
            print(f"[EMAIL] ({provider}) Enviado a {to} — status {resp.status}")
    except urllib.error.HTTPError as e:
        body = e.read().decode()
        print(f"[EMAIL] Error {provider} {e.code}: {body}")
        raise
    except Exception as e:
        print(f"[EMAIL] Error: {e}")
        raise


def send_verification_email(to: str, username: str, code: str, verify_link: str) -> None:
    subject = f"[{settings.APP_NAME}] Tu código de verificación"
    html = f"""
    <div style="font-family:sans-serif;max-width:520px;margin:auto;padding:32px;
                border:1px solid #e5e5e5;border-radius:12px;background:#fafafa">
      <div style="text-align:center;margin-bottom:24px">
        <h2 style="color:#C9A84C;margin:0;font-size:24px">🔒 {settings.APP_NAME}</h2>
        <p style="color:#888;font-size:13px;margin:4px 0 0">Verificación de cuenta</p>
      </div>
      <hr style="border:none;border-top:1px solid #eee;margin:0 0 24px">
      <p style="font-size:15px;color:#333">Hola <strong>{username}</strong>,</p>
      <p style="font-size:14px;color:#555;line-height:1.6">
        Ingresa el siguiente código para completar tu registro.
        Expira en <strong>15 minutos</strong>.
      </p>
      <div style="text-align:center;margin:28px 0">
        <span style="font-size:38px;font-weight:700;letter-spacing:14px;
                     color:#1a1814;background:#f0ead6;padding:16px 28px;
                     border-radius:10px;display:inline-block">{code}</span>
      </div>
      <div style="text-align:center;margin:24px 0">
        <a href="{verify_link}"
           style="display:inline-block;padding:12px 28px;
                  background:linear-gradient(135deg,#8a6f2e,#C9A84C);
                  color:#0E0D0B;border-radius:8px;text-decoration:none;
                  font-weight:600;font-size:14px">
          ✓ Verificar mi cuenta
        </a>
      </div>
      <p style="font-size:13px;color:#888;text-align:center;line-height:1.6">
        Si no creaste esta cuenta, ignora este mensaje.
      </p>
    </div>
    """
    _send_email(to, subject, html)


def send_welcome_email(to: str, username: str) -> None:
    subject = f"¡Bienvenido a {settings.APP_NAME}!"
    html = f"""
    <div style="font-family:sans-serif;max-width:520px;margin:auto;padding:32px;
                border:1px solid #e5e5e5;border-radius:12px;background:#fafafa">
      <div style="text-align:center;margin-bottom:24px">
        <h2 style="color:#C9A84C;margin:0">🔒 {settings.APP_NAME}</h2>
      </div>
      <h3 style="color:#333">¡Tu baúl está listo, {username}!</h3>
      <p style="font-size:14px;color:#555;line-height:1.8">
        Tu cuenta fue verificada exitosamente. Ahora puedes:
      </p>
      <ul style="font-size:14px;color:#555;line-height:2.2">
        <li>🔒 Almacenar archivos con cifrado AES-256</li>
        <li>📁 Organizar por categorías</li>
        <li>⚡ Usar el menú de acceso rápido</li>
        <li>🎨 Personalizar la interfaz</li>
      </ul>
      <div style="text-align:center;margin-top:28px">
        <a href="{settings.FRONTEND_URL}/login"
           style="display:inline-block;padding:12px 28px;
                  background:linear-gradient(135deg,#8a6f2e,#C9A84C);
                  color:#0E0D0B;border-radius:8px;text-decoration:none;font-weight:600">
          Iniciar sesión
        </a>
      </div>
    </div>
    """
    _send_email(to, subject, html)
