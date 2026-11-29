"""
NOVA COMMAND — Optional External Computer Vision Inference Service (YOLOv8 + OpenCV + PyTorch)
Deploy separately and set CV_MODEL_ENDPOINT=http://localhost:8001/inspect in the Node backend environment.
"""
import base64
import io
from typing import List, Optional
import cv2
import numpy as np
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel
from ultralytics import YOLO

app = FastAPI(title="NOVA COMMAND CV Defect Detector", version="1.0.0")
model = YOLO("yolov8n-defects.pt")  # Replace with trained manufacturing defect weights


class InspectRequest(BaseModel):
    image: str  # Data URL or base64 image
    productCategory: str
    productId: str
    batchNumber: str
    passThreshold: float = 65.0
    rejectThreshold: float = 80.0


class BBox(BaseModel):
    x: float
    y: float
    width: float
    height: float


class DefectDetection(BaseModel):
    id: str
    type: str
    severity: str
    confidence: float
    location: str
    bbox: BBox


@app.post("/inspect")
def inspect_image(req: InspectRequest):
    try:
        raw_b64 = req.image.split(",", 1)[1] if "," in req.image else req.image
        img_bytes = base64.b64decode(raw_b64)
        np_arr = np.frombuffer(img_bytes, np.uint8)
        frame = cv2.imdecode(np_arr, cv2.IMREAD_COLOR)
        if frame is None:
            raise ValueError("Unable to decode image bytes")
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Invalid image payload: {exc}")

    h, w = frame.shape[:2]
    results = model.predict(source=frame, conf=0.25, verbose=False)

    defects: List[DefectDetection] = []
    for idx, box in enumerate(results[0].boxes):
        x1, y1, x2, y2 = box.xyxy[0].tolist()
        conf = round(float(box.conf[0]) * 100.0, 1)
        cls_name = model.names[int(box.cls[0])]
        cx = ((x1 + x2) / 2) / w
        cy = ((y1 + y2) / 2) / h
        loc = f"{'Upper' if cy < 0.33 else 'Middle' if cy < 0.66 else 'Lower'} {'Left' if cx < 0.33 else 'Center' if cx < 0.66 else 'Right'}"
        defects.append(
            DefectDetection(
                id=f"DEF-{idx + 1}",
                type=cls_name,
                severity="critical" if conf >= 88 else "high" if conf >= 75 else "medium",
                confidence=conf,
                location=loc,
                bbox=BBox(
                    x=round((x1 / w) * 100, 1),
                    y=round((y1 / h) * 100, 1),
                    width=round(((x2 - x1) / w) * 100, 1),
                    height=round(((y2 - y1) / h) * 100, 1),
                ),
            )
        )

    return {
        "modelName": "YOLOv8 + OpenCV PyTorch Pipeline",
        "imageWidth": w,
        "imageHeight": h,
        "defects": [d.model_dump() for d in defects],
    }
