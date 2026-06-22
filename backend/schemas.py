from pydantic import BaseModel


class GenerateRequest(BaseModel):
    prompt  : str
    symmetry: str = "grid"
    model   : str = "1-OTM"


class GenerateResponse(BaseModel):
    status: str
    image_url: str


class ContactRequest(BaseModel):
    username: str
    email: str
    message: str
