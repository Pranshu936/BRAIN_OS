class ErrorState:
    def __init__(self, success: bool, message: str, status_code: int, **kwargs):
        self.success = success
        self.message = message
        self.status_code = status_code
        self.others = kwargs

    def to_dict(self):
        response = {
            "success": self.success,
            "message": self.message,
            "status_code": self.status_code
        }
        response.update(self.others)
        return response