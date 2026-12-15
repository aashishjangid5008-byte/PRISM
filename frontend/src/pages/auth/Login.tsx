import { useState } from "react";

const Login = () => {
          const [username, setUsername] = useState("");
          const [password, setPassword] = useState("");
          const [message, setMessage] = useState("");

          //Handle login request 
          const handleLogin = async () => {
                    try {
                              const response = await fetch("http://127.0.0.1:8000/login", {
                                        method: "POST", 
                                        headers: {
                                                  "Content-Type" : "application/json",
                                        },
                                        body: JSON.stringify({
                                                  username: username,
                                                  password: password,
                                        }),
                              });
                              
                              const data = await response.json();
                              if (response.ok) {
                                        setMessage(data.message);
                              } else {
                                        setMessage(data.detail || "Login failed!");
                               }

                              console.log(data);
                    } catch (error) {
                              console.error("Login failed : ", error);
                    }
          };
          return (
                    <div>
                              <h1 className="bg-blue-500 text-white p-4 rounded-lg">Welcome to PRISM</h1>
                              <div>
                                        <h1>Login</h1>
                                        <input 
                                                  type = "text" 
                                                  placeholder = "Username"
                                                  value = {username}
                                                  onChange = {(e) => setUsername(e.target.value)}
                                                  className="w-full bg-white text-black border border-gray-400 p-3 rounded-lg mb-4 outline-none focus:border-blue-500"
                                        />
                                        <input 
                                                  type = "password" 
                                                  placeholder = "Password"
                                                  value = {password}
                                                  onChange = {(e) => setPassword(e.target.value)}
                                                  className="w-full bg-white text-black border border-gray-400 p-3 rounded-lg mb-4 outline-none focus:border-blue-500"
                                        />

                                        <button 
                                                  onClick={handleLogin}
                                                  className="bg-blue-500 text-white p-2 rounded"
                                        >
                                                  Login
                                        </button>

                                        {message && (
                                                  <p className="mt-4 text-green-600 font-semibold">
                                                  {message}
                                                  </p>
                                        )}

                              </div>
                    </div>
          );
}

export default Login;