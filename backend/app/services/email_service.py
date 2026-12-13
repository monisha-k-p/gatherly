from abc import ABC, abstractmethod
from email.message import EmailMessage
import html
import logging
import smtplib
from urllib.parse import quote

from app.core.config import get_settings

logger = logging.getLogger("gatherly.email")

# In-memory capture store used strictly in non-production environments for verification
_dispatched_tokens: dict[str, str] = {}


def get_last_dispatched_tokens() -> dict[str, str]:
    """Return non-production captured auth tokens for test verification."""
    return dict(_dispatched_tokens)


class EmailService(ABC):
    """Abstract email delivery interface following Dependency Inversion."""

    @abstractmethod
    def send_verification_email(self, to_email: str, full_name: str, token: str) -> None:
        """Send an email address verification token."""

    @abstractmethod
    def send_password_reset_email(
        self, to_email: str, full_name: str, token: str
    ) -> None:
        """Send a password reset token."""

    @abstractmethod
    def send_booking_confirmation(
        self,
        to_email: str,
        full_name: str,
        event_name: str,
        booking_reference: str,
        tickets_count: int,
        total_price: str,
        *,
        event_datetime: str = "",
        venue: str = "",
        unit_price: str = "",
        booked_at: str = "",
        ticket_url: str = "",
    ) -> None:
        """Send a booking confirmation email."""

    @abstractmethod
    def send_booking_cancellation(
        self,
        to_email: str,
        full_name: str,
        event_name: str,
        booking_reference: str,
        *,
        venue: str = "",
        tickets_count: int = 0,
    ) -> None:
        """Send a booking cancellation email."""

    @staticmethod
    def render_verification_html(full_name: str, token: str, verify_url: str) -> str:
        safe_name = html.escape(full_name)
        safe_token = html.escape(token)
        safe_url = html.escape(verify_url)
        return f"""<!doctype html>
<html>
<body style="margin:0;padding:0;background:#F8FAFC;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#172033;">
  <table width="100%" cellpadding="0" cellspacing="0" style="padding:32px 16px;">
    <tr><td align="center">
      <table width="100%" style="max-width:560px;background:#FFFFFF;border-radius:16px;border:1px solid #E2E8F0;overflow:hidden;">
        <tr><td style="background:#4338CA;padding:24px 32px;color:#FFFFFF;">
          <div style="font-size:20px;font-weight:800;letter-spacing:-0.02em;">Gatherly</div>
          <div style="font-size:13px;color:#E0E7FF;margin-top:4px;">Verify Your Email Address</div>
        </td></tr>
        <tr><td style="padding:32px;">
          <p style="margin:0 0 16px;font-size:15px;">Hi <strong>{safe_name}</strong>,</p>
          <p style="margin:0 0 20px;font-size:14px;line-height:1.6;color:#64748B;">
            Enter the verification token below in your Gatherly Account &amp; Profile page to confirm your email address. This token expires in 30 minutes and can only be used once.
          </p>
          <div style="background:#F8FAFC;border:1px dashed #CBD5E1;border-radius:12px;padding:16px;text-align:center;margin-bottom:24px;">
            <code style="font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:14px;font-weight:700;color:#172033;word-break:break-all;">{safe_token}</code>
          </div>
          <a href="{safe_url}" style="display:inline-block;background:#4338CA;color:#FFFFFF;text-decoration:none;font-weight:600;font-size:14px;padding:12px 24px;border-radius:10px;">
            Open Account &amp; Profile
          </a>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>"""

    @staticmethod
    def render_booking_confirmation_html(
        *,
        full_name: str,
        event_name: str,
        event_datetime: str,
        venue: str,
        booking_reference: str,
        tickets_count: int,
        unit_price: str,
        total_price: str,
        booked_at: str,
        ticket_url: str,
    ) -> str:
        safe_name = html.escape(full_name)
        safe_event = html.escape(event_name)
        safe_date = html.escape(event_datetime or "Scheduled")
        safe_venue = html.escape(venue or "Venue details in digital ticket")
        safe_ref = html.escape(booking_reference)
        safe_booked = html.escape(booked_at or "Just now")
        safe_url = html.escape(ticket_url or "#")
        qr_img_url = (
            "https://api.qrserver.com/v1/create-qr-code/?size=140x140&data="
            + quote(booking_reference)
        )
        return f"""<!doctype html>
<html>
<body style="margin:0;padding:0;background:#F8FAFC;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#172033;">
  <table width="100%" cellpadding="0" cellspacing="0" style="padding:32px 16px;">
    <tr><td align="center">
      <table width="100%" style="max-width:600px;background:#FFFFFF;border-radius:16px;border:1px solid #E2E8F0;overflow:hidden;">
        <tr><td style="background:#4338CA;padding:24px 32px;color:#FFFFFF;">
          <div style="font-size:22px;font-weight:800;letter-spacing:-0.02em;">Gatherly</div>
          <div style="font-size:13px;color:#E0E7FF;margin-top:4px;">Booking Confirmation &amp; Digital Pass</div>
        </td></tr>
        <tr><td style="padding:32px;">
          <div style="display:inline-block;background:#DCFCE7;color:#16A34A;font-size:12px;font-weight:700;padding:6px 12px;border-radius:999px;margin-bottom:16px;">
            CONFIRMED
          </div>
          <h1 style="margin:0 0 8px;font-size:22px;color:#172033;">Your tickets are ready!</h1>
          <p style="margin:0 0 24px;font-size:14px;color:#64748B;">
            Hi <strong>{safe_name}</strong>, thank you for booking with Gatherly. Present your digital pass or QR code at entry.
          </p>
          <table width="100%" cellpadding="0" cellspacing="0" style="background:#F8FAFC;border:1px solid #E2E8F0;border-radius:12px;padding:20px;margin-bottom:24px;">
            <tr><td style="padding-bottom:12px;font-size:16px;font-weight:700;color:#172033;">{safe_event}</td></tr>
            <tr><td style="font-size:13px;color:#64748B;padding-bottom:6px;"><strong>Date &amp; Time:</strong> {safe_date}</td></tr>
            <tr><td style="font-size:13px;color:#64748B;padding-bottom:6px;"><strong>Venue:</strong> {safe_venue}</td></tr>
            <tr><td style="font-size:13px;color:#64748B;padding-bottom:6px;"><strong>Booking Reference:</strong> <span style="font-family:monospace;color:#172033;font-weight:700;">{safe_ref}</span></td></tr>
            <tr><td style="font-size:13px;color:#64748B;padding-bottom:6px;"><strong>Tickets:</strong> {tickets_count} &times; ${html.escape(unit_price or total_price)}</td></tr>
            <tr><td style="font-size:13px;color:#64748B;padding-bottom:6px;"><strong>Total Paid:</strong> <strong style="color:#172033;">${html.escape(total_price)}</strong></td></tr>
            <tr><td style="font-size:12px;color:#64748B;"><strong>Booked On:</strong> {safe_booked}</td></tr>
          </table>
          <div style="text-align:center;margin-bottom:24px;">
            <img src="{qr_img_url}" alt="QR Code {safe_ref}" width="120" height="120" style="border:1px solid #E2E8F0;border-radius:10px;padding:6px;background:#FFFFFF;" />
            <div style="font-family:monospace;font-size:12px;font-weight:700;color:#172033;margin-top:8px;">{safe_ref}</div>
          </div>
          <div style="text-align:center;">
            <a href="{safe_url}" style="display:inline-block;background:#4338CA;color:#FFFFFF;text-decoration:none;font-weight:600;font-size:14px;padding:12px 26px;border-radius:10px;">
              View Digital Ticket
            </a>
          </div>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>"""

    @staticmethod
    def render_booking_cancellation_html(
        *,
        full_name: str,
        event_name: str,
        venue: str,
        booking_reference: str,
        tickets_count: int,
    ) -> str:
        safe_name = html.escape(full_name)
        safe_event = html.escape(event_name)
        safe_venue = html.escape(venue or "Venue")
        safe_ref = html.escape(booking_reference)
        return f"""<!doctype html>
<html>
<body style="margin:0;padding:0;background:#F8FAFC;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#172033;">
  <table width="100%" cellpadding="0" cellspacing="0" style="padding:32px 16px;">
    <tr><td align="center">
      <table width="100%" style="max-width:600px;background:#FFFFFF;border-radius:16px;border:1px solid #E2E8F0;overflow:hidden;">
        <tr><td style="background:#172033;padding:24px 32px;color:#FFFFFF;">
          <div style="font-size:22px;font-weight:800;">Gatherly</div>
          <div style="font-size:13px;color:#CBD5E1;margin-top:4px;">Booking Cancelled Notice</div>
        </td></tr>
        <tr><td style="padding:32px;">
          <div style="display:inline-block;background:#FEE2E2;color:#DC2626;font-size:12px;font-weight:700;padding:6px 12px;border-radius:999px;margin-bottom:16px;">
            CANCELLED &bull; VOID
          </div>
          <h1 style="margin:0 0 8px;font-size:20px;color:#172033;">Booking Cancelled</h1>
          <p style="margin:0 0 20px;font-size:14px;color:#64748B;">
            Hi <strong>{safe_name}</strong>, your booking <strong style="font-family:monospace;color:#172033;">{safe_ref}</strong> for <strong>{safe_event}</strong> ({safe_venue}) has been cancelled.
          </p>
          <p style="margin:0;font-size:13px;color:#DC2626;font-weight:600;">
            Important: This ticket ({tickets_count} seat(s)) is now VOID and cannot be used for admission.
          </p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>"""


class ConsoleEmailService(EmailService):
    """Development/test email adapter that logs messages without external SMTP."""

    def send_verification_email(self, to_email: str, full_name: str, token: str) -> None:
        settings = get_settings()
        if settings.app_env != "production":
            _dispatched_tokens[f"verify_email:{to_email}"] = token
        logger.info("Verification email queued for %s (%s)", to_email, full_name)

    def send_password_reset_email(
        self, to_email: str, full_name: str, token: str
    ) -> None:
        settings = get_settings()
        if settings.app_env != "production":
            _dispatched_tokens[f"reset_password:{to_email}"] = token
        logger.info("Password reset email queued for %s (%s)", to_email, full_name)

    def send_booking_confirmation(
        self,
        to_email: str,
        full_name: str,
        event_name: str,
        booking_reference: str,
        tickets_count: int,
        total_price: str,
        *,
        event_datetime: str = "",
        venue: str = "",
        unit_price: str = "",
        booked_at: str = "",
        ticket_url: str = "",
    ) -> None:
        logger.info(
            "Booking confirmation email queued for %s: %s (%s x %d, $%s, %s)",
            to_email,
            booking_reference,
            event_name,
            tickets_count,
            total_price,
            venue or "venue",
        )

    def send_booking_cancellation(
        self,
        to_email: str,
        full_name: str,
        event_name: str,
        booking_reference: str,
        *,
        venue: str = "",
        tickets_count: int = 0,
    ) -> None:
        logger.info(
            "Booking cancellation email queued for %s: %s (%s)",
            to_email,
            booking_reference,
            event_name,
        )


class SMTPEmailService(EmailService):
    """Production SMTP email adapter when SMTP_HOST is configured."""

    def _send(
        self,
        to_email: str,
        subject: str,
        text_body: str,
        html_body: str | None = None,
    ) -> None:
        settings = get_settings()
        if not settings.smtp_host:
            return
        msg = EmailMessage()
        msg["Subject"] = subject
        msg["From"] = settings.smtp_from_email
        msg["To"] = to_email
        msg.set_content(text_body)
        if html_body:
            msg.add_alternative(html_body, subtype="html")

        with smtplib.SMTP(settings.smtp_host, settings.smtp_port, timeout=10) as server:
            server.starttls()
            if settings.smtp_username and settings.smtp_password:
                server.login(settings.smtp_username, settings.smtp_password)
            server.send_message(msg)

    def send_verification_email(self, to_email: str, full_name: str, token: str) -> None:
        settings = get_settings()
        verify_url = f"{settings.frontend_base_url.rstrip('/')}/profile"
        html_body = self.render_verification_html(full_name, token, verify_url)
        text_body = (
            f"Hi {full_name},\n\n"
            f"Verify your Gatherly email using this token: {token}\n"
            f"Open {verify_url} to complete verification.\n"
        )
        self._send(to_email, "Verify your Gatherly email", text_body, html_body)

    def send_password_reset_email(
        self, to_email: str, full_name: str, token: str
    ) -> None:
        self._send(
            to_email,
            "Reset your Gatherly password",
            f"Hi {full_name},\n\nUse this reset token in Gatherly: {token}\n",
        )

    def send_booking_confirmation(
        self,
        to_email: str,
        full_name: str,
        event_name: str,
        booking_reference: str,
        tickets_count: int,
        total_price: str,
        *,
        event_datetime: str = "",
        venue: str = "",
        unit_price: str = "",
        booked_at: str = "",
        ticket_url: str = "",
    ) -> None:
        html_body = self.render_booking_confirmation_html(
            full_name=full_name,
            event_name=event_name,
            event_datetime=event_datetime,
            venue=venue,
            booking_reference=booking_reference,
            tickets_count=tickets_count,
            unit_price=unit_price,
            total_price=total_price,
            booked_at=booked_at,
            ticket_url=ticket_url,
        )
        text_body = (
            f"Hi {full_name},\n\n"
            f"Your booking for {event_name} is CONFIRMED.\n"
            f"Reference: {booking_reference}\n"
            f"Date: {event_datetime}\n"
            f"Venue: {venue}\n"
            f"Tickets: {tickets_count}\n"
            f"Total Paid: ${total_price}\n"
            f"Digital Ticket: {ticket_url}\n"
        )
        self._send(
            to_email,
            f"Booking Confirmed: {booking_reference} — {event_name}",
            text_body,
            html_body,
        )

    def send_booking_cancellation(
        self,
        to_email: str,
        full_name: str,
        event_name: str,
        booking_reference: str,
        *,
        venue: str = "",
        tickets_count: int = 0,
    ) -> None:
        html_body = self.render_booking_cancellation_html(
            full_name=full_name,
            event_name=event_name,
            venue=venue,
            booking_reference=booking_reference,
            tickets_count=tickets_count,
        )
        text_body = (
            f"Hi {full_name},\n\n"
            f"Your booking {booking_reference} for {event_name} has been CANCELLED (VOID).\n"
        )
        self._send(
            to_email,
            f"Booking Cancelled: {booking_reference}",
            text_body,
            html_body,
        )


def get_email_service() -> EmailService:
    """Resolve the configured email delivery adapter."""
    settings = get_settings()
    if settings.smtp_host:
        return SMTPEmailService()
    return ConsoleEmailService()
