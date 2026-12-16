import { useState } from 'react'
import Login from "./pages/auth/Login.tsx"


function App() {
  const [count, setCount] = useState(0)

  return (
    <>
      <Login></Login>
    </>
  );
}

export default App
