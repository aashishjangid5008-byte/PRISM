import { BrowserRouter, Routes, Route, NavLink, Navigate } from "react-router-dom";
import { useState } from "react";
import Login from "./pages/auth/Login.tsx"
import DatasetUpload from "./pages/DatasetUpload";

const NAV_ITEMS = [
  { name: "Login", path: "/login" },
  { name: "Dataset Upload", path: "/dataset-upload" },
];

function App() {
  const [count, setCount] = useState(0)

  return (
<<<<<<< HEAD
    <>
      <Login></Login>
    </>
=======
    <BrowserRouter>
    <div className="bg-gray-200 p-6 max-w-4xl mx-auto space-y-6">
    <header className="bg-white p-4 rounded-lg shadow">
      <h1>PRISM</h1>
    </header>
      <nav>
        <ul>
          <div className="bg-white p-4 rounded-lg shadow">
          {NAV_ITEMS.map((item) => (
            <div className="bg-blue-500 text-white p-1 rounded mb-2 hover:bg-blue-400">
              <NavLink 
              key={item.path} 
              to={item.path} 
              className="block p-1 rounded mb-1 hover:bg-blue-400">
                {item.name}
              </NavLink>
              </div>
          ))}
          </div>
        </ul>
      </nav>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/dataset-upload" element={<DatasetUpload />} />
      </Routes>
    </div>
    </BrowserRouter>
>>>>>>> c6b34865fd311a5d3777c765525b953794a00060
  );
}

export default App
