from typing import Literal
import joblib
import pandas as pd
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

app = FastAPI()
app.add_middleware(CORSMiddleware, allow_origins=["http://localhost:5173","http://localhost:5174"],
                   allow_methods=["*"], allow_headers=["*"])
model = joblib.load("model.pkl")

class Reading(BaseModel):
    type: Literal["L", "M", "H"]
    air_temp: float
    process_temp: float
    rpm: float
    torque: float
    tool_wear: float

@app.post("/predict")
def predict(r: Reading):
    values = {
        "Type": {"H": 0, "L": 1, "M": 2}[r.type],
        "Air temperature [K]": r.air_temp,
        "Process temperature [K]": r.process_temp,
        "Rotational speed [rpm]": r.rpm,
        "Torque [Nm]": r.torque,
        "Tool wear [min]": r.tool_wear,
        "Temp_diff": r.process_temp - r.air_temp,
        "Power": r.torque * r.rpm * 2 * 3.14159 / 60,
    }
    row = pd.DataFrame([values])[list(model.feature_names_in_)]
    return {"failure": int(model.predict(row)[0])}