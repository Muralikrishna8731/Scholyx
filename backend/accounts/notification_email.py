from django.core.mail import EmailMultiAlternatives
from django.template.loader import render_to_string


def send_notification(template, subject, recipient, context):
    message = EmailMultiAlternatives(
        subject=subject,
        body=render_to_string(f"emails/{template}.txt", context),
        to=[recipient],
    )
    message.attach_alternative(
        render_to_string(f"emails/{template}.html", context), "text/html"
    )
    if message.send() != 1:
        raise OSError("Email backend did not submit the message.")
