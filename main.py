from typing import Literal
import os
import joblib
import pandas as pd
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

app = FastAPI()
origins = ["http://localhost:5173", "http://localhost:5174", "https://desstion-tree-predictive.vercel.app"]
if os.getenv("FRONTEND_URL"):
    origins.append(os.getenv("FRONTEND_URL"))

app.add_middleware(CORSMiddleware, allow_origins=origins,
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
    risk = float(model.predict_proba(row)[0][1])
    return {"failure": int(risk >= 0.5), "risk": round(risk, 3)}

@app.get("/points")
def points():
    df = pd.read_csv("ai4i2020.csv")
    df = pd.concat([df[df["Machine failure"] == 0].sample(600, random_state=1),
                    df[df["Machine failure"] == 1]])
    df = df.rename(columns={"Rotational speed [rpm]": "rpm", "Torque [Nm]": "torque",
                            "Tool wear [min]": "tool_wear", "Machine failure": "failure"})
    return df[["rpm", "torque", "tool_wear", "failure"]].to_dict("records")
@app.get("/importance")
def importance():
    return dict(zip(model.feature_names_in_, model.feature_importances_.tolist()))