import { useState } from 'react'
import Login from "./pages/auth/Login.tsx"


function App() {
  const [count, setCount] = useState(0)

  return (
    <>
      <h1>PRISM</h1>
      <Login></Login>
    </>
  );
}

export default App
