
import { useState, useEffect } from 'react';
import MainContainer from "../components/MainContainer";
import QRRegistrationContainer from "../components/QRRegistrationContainer";
import QRScannerContainer from '../components/QRScannerContainer';
import '../styleAttendance.css';
import { apiFetch } from "../auth/api.js";

const Main = () => {

    const [data, setData] = useState([]);
    const [activePage, setActivePage] = useState("main");

    const getData = async () => {
        try {
            const response = await apiFetch("/employee/all");
            if (!response.ok) {
                throw new Error("Failed to fetch attendance records");
            }
            const result = await response.json();
            setData(result);
        } catch (error) {
            console.log("Fetch Error:", error.message);
        }
    };

    useEffect(() => {
        let cancelled = false;
        apiFetch("/employee/all")
            .then(response => {
                if (!response.ok) {
                    throw new Error("Failed to fetch attendance records");
                }
                return response.json();
            })
            .then(result => {
                if (!cancelled) {
                    setData(result);
                }
            })
            .catch(error => console.log("Fetch Error:", error.message));
        return () => {
            cancelled = true;
        };
    }, []);

    return (
        <>
            {activePage === "main" && (
                <MainContainer
                    data={data}
                    onQrRegistration={() => setActivePage("qr")}
                    onQrScan={() => setActivePage("scanner")}
                />
            )}
            {activePage === "qr" && (
                <QRRegistrationContainer
                    onBack={() => setActivePage("main")}
                />
            )}
            {activePage === "scanner" && (
                <QRScannerContainer
                    onBack={() => setActivePage("main")}
                    onAttendanceUpdated={getData}
                />
            )}
        </>
    );
};

export default Main;
