from django.contrib.staticfiles import finders
from django.test import SimpleTestCase
from django.urls import reverse
from drf_spectacular.validation import validate_schema

from scholarships.serializers import ScholarshipQuerySerializer


class DocumentationTests(SimpleTestCase):
    def test_swagger_ui(self):
        page = self.client.get(reverse("swagger-ui"))
        self.assertContains(page, "SwaggerUIBundle")
        self.assertContains(page, reverse("schema"))
        bundle = "drf_spectacular_sidecar/swagger-ui-dist/swagger-ui-bundle.js"
        self.assertContains(page, bundle)
        self.assertTrue(finders.find(bundle))

    def test_api_contract(self):
        result = self.client.get(reverse("schema"), {"format": "json"})
        self.assertEqual(result.status_code, 200)
        schema = result.json()
        validate_schema(schema)
        self.assertEqual(schema["components"]["securitySchemes"]["jwtAuth"]["scheme"], "bearer")
        paths = schema["paths"]
        public = {
            "auth/register/", "auth/login/", "auth/refresh/", "auth/email/confirm/",
            "scholarships/", "scholarships/{id}/", "scholarships/filter-options/",
        }
        routes = {
            "auth/register/": "post", "auth/login/": "post", "auth/logout/": "post",
            "auth/refresh/": "post", "auth/email/request/": "post", "auth/email/confirm/": "post",
            "profile/me/": "get patch", "scholarships/": "get", "scholarships/{id}/": "get",
            "scholarships/filter-options/": "get", "eligibility/": "get",
            "eligibility/check": "post", "eligibility/check/": "post",
            "scholarships/{scholarship_id}/eligibility/": "get",
            "applications/": "get post", "applications/{id}/": "get put patch",
        }
        for route, methods in routes.items():
            operations = paths["/api/" + route]
            self.assertEqual(set(operations), set(methods.split()))
            for method, operation in operations.items():
                with self.subTest(route=route, method=method):
                    security = operation.get("security", [])
                    if route in public:
                        self.assertTrue(not security or {} in security)
                    else:
                        self.assertEqual(security, [{"jwtAuth": []}])
                        self.assertIn("401", operation["responses"])
                    success = next(r for code, r in operation["responses"].items() if code.startswith("2"))
                    self.assertIn("examples", success["content"]["application/json"])
                    if method != "get" and route != "auth/email/request/":
                        self.assertIn("examples", operation["requestBody"]["content"]["application/json"])

        params = paths["/api/scholarships/"]["get"]["parameters"]
        self.assertEqual({p["name"] for p in params}, set(ScholarshipQuerySerializer().fields) | {
            "page", "page_size",
        })
