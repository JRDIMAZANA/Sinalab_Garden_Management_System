
import { useEffect, useRef, useState } from "react";
import jsQR from "jsqr";

const QRScannerContainer = ({ onBack, onAttendanceUpdated }) => {

    const [message, setMessage] = useState("Preparing camera...");

    const videoRef = useRef(null);
    const canvasRef = useRef(null);

    // Keep the latest callback without restarting the camera.
    const attendanceCallbackRef = useRef(onAttendanceUpdated);

    useEffect(() => {
        attendanceCallbackRef.current = onAttendanceUpdated;
    }, [onAttendanceUpdated]);

    useEffect(() => {

        let stream;
        let animationFrame;
        let isMounted = true;
        let isProcessing = false;
        let lastScanTime = 0;
        let lastScannedCode = null;

        const startScanner = async () => {

            try {
                setMessage("Opening webcam...");

                stream = await navigator.mediaDevices.getUserMedia({
                    video: true,
                    audio: false
                });

                if (!isMounted) {
                    stream.getTracks().forEach(track => track.stop());
                    return;
                }

                const video = videoRef.current;

                video.srcObject = stream;
                await video.play();

                if (!isMounted) return;

                setMessage("Camera active. Looking for QR codes...");

                const canvas = canvasRef.current;
                const context = canvas.getContext("2d", {
                    willReadFrequently: true
                });

                const scanFrame = async (timestamp) => {

                    if (!isMounted) return;

                    if (
                        !isProcessing &&
                        video.readyState >= 2 &&
                        video.videoWidth > 0 &&
                        timestamp - lastScanTime >= 150
                    ) {

                        lastScanTime = timestamp;

                        canvas.width = video.videoWidth;
                        canvas.height = video.videoHeight;

                        context.drawImage(
                            video,
                            0,
                            0,
                            canvas.width,
                            canvas.height
                        );

                        const imageData = context.getImageData(
                            0,
                            0,
                            canvas.width,
                            canvas.height
                        );

                        const code = jsQR(
                            imageData.data,
                            imageData.width,
                            imageData.height,
                            {
                                inversionAttempts: "attemptBoth"
                            }
                        );

                        if (code && code.data) {

                            if (code.data !== lastScannedCode) {

                                isProcessing = true;
                                lastScannedCode = code.data;

                                setMessage(
                                    "QR detected! Employee ID: " + code.data
                                );

                                try {

                                    const response = await fetch(
                                        "http://127.0.0.1:3000/employee/scan",
                                        {
                                            method: "POST",
                                            headers: {
                                                "Content-Type": "application/json"
                                            },
                                            body: JSON.stringify({
                                                Employee_ID: code.data
                                            })
                                        }
                                    );

                                    const result = await response.json();
                                    if (!response.ok) {
                                        throw new Error(
                                            result.error || "Attendance failed"
                                        );
                                    }

                                    if (isMounted) {
                                        setMessage(
                                            result.message +
                                            " Please scan the next QR code."
                                        );

                                        if (attendanceCallbackRef.current) {
                                            await attendanceCallbackRef.current();
                                        }
                                    }
                                } catch (error) {
                                    if (isMounted) {
                                        setMessage(
                                            "Attendance Error: " + error.message
                                        );
                                    }
                                    console.error(error);
                                } finally {
                                    isProcessing = false;
                                }
                            }
                        } else {
                            lastScannedCode = null;
                        }
                    }
                    if (isMounted) {
                        animationFrame = requestAnimationFrame(scanFrame);
                    }
                };
                animationFrame = requestAnimationFrame(scanFrame);
            } catch (error) {
                if (isMounted) {
                    setMessage("Camera Error: " + error.message);
                    console.error(error);
                }
            }
        };

        startScanner();
        return () => {
            isMounted = false;
            cancelAnimationFrame(animationFrame);
            if (stream) {
                stream.getTracks().forEach(track => track.stop());
            }
        };
    }, []);
    
    return (
        <div style={{ textAlign: "center" }}>
            <h1 className="h1">QR Scanner</h1>
            <video
                ref={videoRef}
                autoPlay
                muted
                playsInline
                style={{
                    width: "400px",
                    maxWidth: "100%",
                    height: "300px",
                    objectFit: "cover",
                    backgroundColor: "black",
                    border: "2px solid #555"
                }}
            />

            <canvas
                ref={canvasRef} 
                style={{ display: "none" }}/>
            <p className="p">{message}</p>
            <button className="button" onClick={onBack}> Return to Attendance Page </button>
        </div>
    );
};

export default QRScannerContainer;
