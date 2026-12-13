
from django.urls import path
from rest_framework_simplejwt.views import (
    TokenObtainPairView,
    TokenRefreshView,
)

from . import schema
from .verification import confirm_email, request_email_verification
from .views import logout, register


@schema.login
class LoginView(TokenObtainPairView):
    pass


@schema.refresh
class RefreshView(TokenRefreshView):
    pass


urlpatterns = [
    path("register/", register, name="register"),
    path("logout/", logout, name="logout"),
    path("login/", LoginView.as_view(), name="token_obtain_pair"),
    path("refresh/", RefreshView.as_view(), name="token_refresh"),
    path("email/request/", request_email_verification, name="email-verification-request"),
    path("email/confirm/", confirm_email, name="email-verification-confirm"),
]
