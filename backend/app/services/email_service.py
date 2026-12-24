import re
import smtplib
import urllib.request
import urllib.error
import json
from email.message import EmailMessage
from email.utils import formataddr
from ..core.config import settings


def _print_local(to: str, subject: str, html_body: str) -> None:
    text = re.sub(r"<[^>]+>", " ", html_body)
    text = re.sub(r"\s+", " ", text).strip()
    print("\n" + "=" * 60)
    print(f"[CORREO LOCAL] Para: {to}")
    print(f"Asunto: {subject}")
    print(text)
    print("=" * 60 + "\n")


def _send_with_provider(to: str, subject: str, html_body: str, provider: str) -> None:
    if settings.LOCAL_MODE:
        _print_local(to, subject, html_body)
        return

    if provider == "Gmail":
        if not settings.SMTP_USER or not settings.SMTP_PASSWORD:
            raise RuntimeError("Gmail SMTP no está configurado.")

        plain_body = re.sub(r"<[^>]+>", " ", html_body)
        plain_body = re.sub(r"\s+", " ", plain_body).strip()

        message = EmailMessage()
        message["Subject"] = subject
        message["From"] = formataddr((settings.APP_NAME, settings.SMTP_USER))
        message["To"] = to
        message.set_content(plain_body)
        message.add_alternative(html_body, subtype="html")

        with smtplib.SMTP(
            settings.SMTP_HOST,
            settings.SMTP_PORT,
            timeout=20
        ) as server:
            server.ehlo()
            server.starttls()
            server.ehlo()
            server.login(settings.SMTP_USER, settings.SMTP_PASSWORD)
            server.send_message(message)

        print(f"[EMAIL] (Gmail) Envío aceptado para: {to}")
        return

    if provider == "Brevo":
        api_key = settings.BREVO_API_KEY
        sender = settings.BREVO_EMAIL_FROM or settings.EMAIL_FROM

        if not api_key or not sender:
            raise RuntimeError("Brevo no está configurado.")

        payload = {
            "sender": {"email": sender},
            "to": [{"email": to}],
            "subject": subject,
            "htmlContent": html_body
        }

        request = urllib.request.Request(
            "https://api.brevo.com/v3/smtp/email",
            data=json.dumps(payload).encode("utf-8"),
            headers={
                "accept": "application/json",
                "api-key": api_key,
                "content-type": "application/json"
            },
            method="POST"
        )

    elif provider == "Resend":
        api_key = settings.RESEND_API_KEY
        sender = settings.RESEND_EMAIL_FROM or settings.EMAIL_FROM

        if not api_key or not sender:
            raise RuntimeError("Resend no está configurado.")

        payload = {
            "from": sender,
            "to": [to],
            "subject": subject,
            "html": html_body
        }

        request = urllib.request.Request(
            "https://api.resend.com/emails",
            data=json.dumps(payload).encode("utf-8"),
            headers={
                "Authorization": f"Bearer {api_key}",
                "Content-Type": "application/json"
            },
            method="POST"
        )

    else:
        raise ValueError(f"Proveedor de correo desconocido: {provider}")

    try:
        with urllib.request.urlopen(request, timeout=15) as response:
            response.read()
            print(f"[EMAIL] ({provider}) Envío aceptado para: {to}")

    except urllib.error.HTTPError as error:
        detail = error.read().decode("utf-8", errors="replace")
        raise RuntimeError(
            f"{provider} respondió HTTP {error.code}: {detail}"
        ) from error


def _send_automatic(to: str, subject: str, html_body: str) -> None:
    if settings.LOCAL_MODE:
        _print_local(to, subject, html_body)
        return

    providers = ("Gmail", "Brevo", "Resend")
    errors = []

    for provider in providers:
        try:
            _send_with_provider(to, subject, html_body, provider)
            return
        except Exception as error:
            errors.append(f"{provider}: {error}")
            print(f"[EMAIL] Falló {provider}: {error}")

    raise RuntimeError(
        "No se pudo enviar el correo con ningún proveedor. "
        + " | ".join(errors)
    )


def _send_email(to: str, subject: str, html_body: str) -> None:
    _send_automatic(to, subject, html_body)


def _send_security_email(to: str, subject: str, html_body: str) -> None:
    _send_automatic(to, subject, html_body)


def send_verification_email(to: str, username: str, code: str, verify_link: str) -> None:
    subject = f"[{settings.APP_NAME}] Tu código de verificación"

    html = f"""
    <div style="font-family:sans-serif;max-width:520px;margin:auto;padding:32px;
                border:1px solid #e5e5e5;border-radius:12px;background:#fafafa">
      <div style="text-align:center;margin-bottom:24px">
        <h2 style="color:#C9A84C;margin:0;font-size:24px">🔐 {settings.APP_NAME}</h2>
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
          ✔ Verificar mi cuenta
        </a>
      </div>
      <p style="font-size:13px;color:#888;text-align:center;line-height:1.6">
        Si no creaste esta cuenta, ignora este mensaje.
      </p>
    </div>
    """

    _send_security_email(to, subject, html)


def send_welcome_email(to: str, username: str) -> None:
    subject = f"¡Bienvenido a {settings.APP_NAME}!"

    html = f"""
    <div style="font-family:sans-serif;max-width:520px;margin:auto;padding:32px;
                border:1px solid #e5e5e5;border-radius:12px;background:#fafafa">
      <div style="text-align:center;margin-bottom:24px">
        <h2 style="color:#C9A84C;margin:0">🔐 {settings.APP_NAME}</h2>
      </div>
      <h3 style="color:#333">¡Tu baúl está listo, {username}!</h3>
      <p style="font-size:14px;color:#555;line-height:1.8">
        Tu cuenta fue verificada exitosamente. Ahora puedes:
      </p>
      <ul style="font-size:14px;color:#555;line-height:2.2">
        <li>🔐 Almacenar archivos con cifrado AES-256</li>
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


def send_password_reset_email(to: str, username: str, code: str) -> None:
    subject = f"[{settings.APP_NAME}] Código para restablecer tu contraseña"

    html = f"""
    <div style="font-family:sans-serif;max-width:520px;margin:auto;padding:32px;
                border:1px solid #e5e5e5;border-radius:12px;background:#fafafa">
      <div style="text-align:center;margin-bottom:24px">
        <h2 style="color:#C9A84C;margin:0;font-size:24px">🔐 {settings.APP_NAME}</h2>
        <p style="color:#888;font-size:13px;margin:4px 0 0">Restablecer contraseña</p>
      </div>
      <hr style="border:none;border-top:1px solid #eee;margin:0 0 24px">
      <p style="font-size:15px;color:#333">Hola <strong>{username}</strong>,</p>
      <p style="font-size:14px;color:#555;line-height:1.6">
        Usa el siguiente código para crear una nueva contraseña.
        Expira en <strong>15 minutos</strong>.
      </p>
      <div style="text-align:center;margin:28px 0">
        <span style="font-size:38px;font-weight:700;letter-spacing:14px;
                     color:#1a1814;background:#f0ead6;padding:16px 28px;
                     border-radius:10px;display:inline-block">{code}</span>
      </div>
      <p style="font-size:13px;color:#888;text-align:center;line-height:1.6">
        Si no solicitaste este cambio, ignora este mensaje.
      </p>
    </div>
    """

    _send_security_email(to, subject, html)