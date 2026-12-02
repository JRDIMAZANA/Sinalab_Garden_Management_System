
import { useState, useEffect } from "react";

const MainContainer = ({ data, onQrRegistration, onQrScan }) => {

  const [time, setTime] = useState(new Date());

  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  const [selectedEmployees, setSelectedEmployees] = useState([]);

  useEffect(() => {
    const timer = setInterval(() => {
      setTime(new Date());
    }, 1000);

    return () => clearInterval(timer);
  }, []);

  const employeesList = [
    ...new Map(
      data.map((employee) => [
        employee.Employee_ID,
        employee
      ])
    ).values()
  ];

  const toggleEmployee = (id) => {
    setSelectedEmployees((previous) =>
      previous.includes(String(id))
        ? previous.filter((employeeId) => employeeId !== String(id))
        : [...previous, String(id)]
    );
  };

  const filteredData = data.filter((employees) => {

    const matchesStartDate =
      !startDate || employees.Date >= startDate;

    const matchesEndDate =
      !endDate || employees.Date <= endDate;

    const matchesEmployee =
      selectedEmployees.length === 0 ||
      selectedEmployees.includes(String(employees.Employee_ID));

    return matchesStartDate && matchesEndDate && matchesEmployee;
  })
  .sort((a, b) => {
    const dateA = new Date(`${a.Date}T${a.TimeIn}`);
    const dateB = new Date(`${b.Date}T${b.TimeIn}`);
    return dateB - dateA;
  });
  const groupedData = Object.groupBy(
    filteredData,
    (employee) => employee.Date
  );
  const clearFilters = () => {
    setStartDate("");
    setEndDate("");
    setSelectedEmployees([]);
  };

  return (
    <>
      <h1 className="h1">Attendance System Tab</h1>
      <div id="FilterContainer">
        <div className="Selector">
          <label>Start Date</label>
          <input
            className="input"
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
          />
        </div>
        <div className="Selector">
          <label>End Date</label>
          <input
            className="input"
            type="date"
            min={startDate || undefined}
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
          />
        </div>
        <div className="Selector">
          <label>Select Employees</label>
          <details className="EmployeeDropdown">
            <summary>
              {selectedEmployees.length === 0
                ? "All Employees"
                : `${selectedEmployees.length} Employee(s) Selected`}
            </summary>
            <div className="EmployeeDropdownList">
              {employeesList.map((employee) => (
                <label
                  key={employee.Employee_ID}
                  className="EmployeeOption"
                >
                  <input
                    type="checkbox"
                    checked={selectedEmployees.includes(
                      String(employee.Employee_ID)
                    )}
                    onChange={() => toggleEmployee(employee.Employee_ID)}
                  />
                  {employee.Employee_Name}
                </label>
              ))}
              {employeesList.length === 0 && (
                <p>No employees available.</p>
              )}
            </div>
          </details>
        </div>
        <div className="Selector Clock">
          <label>Current Time</label>
          <h3>{time.toLocaleTimeString()}</h3>
        </div>
      </div>
      <div className="button_container">
        <button className="button" onClick={clearFilters}>
          Clear Filters
        </button>
      </div>

      <div className="AttendanceTables">
        {Object.entries(groupedData).length > 0 ? (
          Object.entries(groupedData)
            .sort(([dateA], [dateB]) => dateB.localeCompare(dateA))
            .map(([date, employees]) => (
              <div
                className="DateTableContainer"
                key={date}
              >
                <h2 className="DateHeading">
                  {new Date(date + "T00:00:00").toLocaleDateString(
                    "en-US",
                    {
                      year: "numeric",
                      month: "long",
                      day: "numeric"
                    }
                  )}
                </h2>
                <table className="table">
                  <thead>
                    <tr>
                      <th className="th">Employee_ID</th>
                      <th className="th">Employee_Name</th>
                      <th className="th">TimeIn</th>
                    </tr>
                  </thead>
                  <tbody>
                    {employees.map((employee, index) => (
                      <tr
                        key={`${employee.Employee_ID}-${employee.TimeIn}-${index}`} >
                        <td className="td"> {employee.Employee_ID}
                        </td>
                        <td className="td">{employee.Employee_Name}
                        </td>
                        <td className="td"> {employee.TimeIn}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ))
        ) : (
          <p>No employee records available.</p> )}
      </div>

      <div className="button_container">
        <button className="button" onClick={onQrScan}> QR Scan </button>
        <button className="button" onClick={onQrRegistration}> QR Registration </button>
      </div>

    </>
  );
};

export default MainContainer;
