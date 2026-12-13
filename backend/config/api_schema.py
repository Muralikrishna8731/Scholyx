from drf_spectacular.openapi import AutoSchema


class ScholyxSchema(AutoSchema):
    def get_operation_id(self):
        # The two eligibility POST routes differ only by a trailing slash.
        if self.path == "/api/eligibility/check":
            return "eligibility_check_no_slash"
        return super().get_operation_id()
