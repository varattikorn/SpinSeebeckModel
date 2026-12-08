# backend/server.py
from fastapi import FastAPI, Query
from fastapi.middleware.cors import CORSMiddleware
from physics_engine import ELEMENTS_DATA, simulate_element, evaluate_comparisons

app = FastAPI(title="Spin Seebeck Python Physics Engine")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.get("/api/elements")
def get_elements():
    return ELEMENTS_DATA

@app.get("/api/simulate")
def get_simulation(
    symbol: str = Query("Pt"),
    deltaT: float = Query(20.0),
    thickness: float = Query(15.0),
    lengthL: float = Query(4.2)
):
    return simulate_element(symbol, deltaT, thickness, lengthL)

@app.get("/api/comparisons")
def get_comparisons():
    return evaluate_comparisons()