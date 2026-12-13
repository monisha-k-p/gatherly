from abc import ABC, abstractmethod
from email.message import EmailMessage
import logging
import smtplib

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
    ) -> None:
        """Send a booking confirmation email."""

    @abstractmethod
    def send_booking_cancellation(
        self,
        to_email: str,
        full_name: str,
        event_name: str,
        booking_reference: str,
    ) -> None:
        """Send a booking cancellation email."""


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
    ) -> None:
        logger.info(
            "Booking confirmation email queued for %s: %s (%s x %d, %s)",
            to_email,
            booking_reference,
            event_name,
            tickets_count,
            total_price,
        )

    def send_booking_cancellation(
        self,
        to_email: str,
        full_name: str,
        event_name: str,
        booking_reference: str,
    ) -> None:
        logger.info(
            "Booking cancellation email queued for %s: %s (%s)",
            to_email,
            booking_reference,
            event_name,
        )


class SMTPEmailService(EmailService):
    """Production SMTP email adapter when SMTP_HOST is configured."""

    def _send(self, to_email: str, subject: str, body: str) -> None:
        settings = get_settings()
        if not settings.smtp_host:
            return
        msg = EmailMessage()
        msg["Subject"] = subject
        msg["From"] = settings.smtp_from_email
        msg["To"] = to_email
        msg.set_content(body)

        with smtplib.SMTP(settings.smtp_host, settings.smtp_port, timeout=10) as server:
            server.starttls()
            if settings.smtp_username and settings.smtp_password:
                server.login(settings.smtp_username, settings.smtp_password)
            server.send_message(msg)

    def send_verification_email(self, to_email: str, full_name: str, token: str) -> None:
        self._send(
            to_email,
            "Verify your Gatherly email",
            f"Hi {full_name},\n\nUse this verification token in Gatherly: {token}\n",
        )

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
    ) -> None:
        self._send(
            to_email,
            f"Booking Confirmed: {booking_reference}",
            (
                f"Hi {full_name},\n\nYour booking for {event_name} is confirmed.\n"
                f"Reference: {booking_reference}\nTickets: {tickets_count}\nTotal: {total_price}\n"
            ),
        )

    def send_booking_cancellation(
        self,
        to_email: str,
        full_name: str,
        event_name: str,
        booking_reference: str,
    ) -> None:
        self._send(
            to_email,
            f"Booking Cancelled: {booking_reference}",
            (
                f"Hi {full_name},\n\nYour booking {booking_reference} for {event_name} "
                "has been cancelled.\n"
            ),
        )


def get_email_service() -> EmailService:
    """Resolve the configured email delivery adapter."""
    settings = get_settings()
    if settings.smtp_host:
        return SMTPEmailService()
    return ConsoleEmailService()
