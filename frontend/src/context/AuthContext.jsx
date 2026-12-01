import React, {
  createContext,
  useState,
  useContext,
  useEffect,
  useCallback
} from "react";

import api from "../api/client";

const AuthContext = createContext(null);

// Get the actual response data
const getResponseData = (response) => {
  if (
      response &&
      response.data &&
      response.data.data
  ) {
      return response.data.data;
  }

  if (response && response.data) {
      return response.data;
  }

  return {};
};

// Get token from API response
const getTokenFromResponse = (response) => {
  const data = getResponseData(response);

  if (data.token) {
      return data.token;
  }

  if (data.access_token) {
      return data.access_token;
  }

  return null;
};

// Get user from API response
const getUserFromResponse = (response) => {
  const data = getResponseData(response);

  if (data.user) {
      return data.user;
  }

  if (data.id) {
      return data;
  }

  return null;
};

// Get user roles
const getUserRoles = (userData) => {
  if (!userData) {
      return [];
  }

  if (Array.isArray(userData.roles)) {
      return userData.roles.map((role) => {
          if (typeof role === "string") {
              return role;
          }

          if (role && role.name) {
              return role.name;
          }

          return null;
      }).filter(Boolean);
  }

  if (userData.role) {
      if (typeof userData.role === "string") {
          return [userData.role];
      }

      if (userData.role.name) {
          return [userData.role.name];
      }
  }

  return [];
};

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);

  const [token, setToken] = useState(
      localStorage.getItem("token")
  );

  const [loading, setLoading] = useState(true);

  // Clear authentication information
  const clearAuthentication = useCallback(() => {
      localStorage.removeItem("token");
      localStorage.removeItem("user");

      setToken(null);
      setUser(null);
  }, []);

  // Verify saved token when application starts
  useEffect(() => {
      let active = true;

      const initializeAuthentication = async () => {
          const savedToken = localStorage.getItem("token");

          if (!savedToken) {
              if (active) {
                  setToken(null);
                  setUser(null);
                  setLoading(false);
              }

              return;
          }

          try {
              const response = await api.get("/auth/me");

              const currentUser = getUserFromResponse(response);

              if (!currentUser || !currentUser.id) {
                  throw new Error("Invalid user information from server.");
              }

              if (active) {
                  localStorage.setItem(
                      "user",
                      JSON.stringify(currentUser)
                  );

                  setToken(savedToken);
                  setUser(currentUser);
              }
          } catch (error) {
              console.error(
                  "Authentication verification failed:",
                  error
              );

              if (active) {
                  clearAuthentication();
              }
          } finally {
              if (active) {
                  setLoading(false);
              }
          }
      };

      initializeAuthentication();

      return () => {
          active = false;
      };
  }, [clearAuthentication]);

  // Login
  const login = async (email, password) => {
    try {
        const response = await api.post("/auth/login", {
            email: email,
            password: password
        });

        const newToken = getTokenFromResponse(response);

        if (!newToken) {
            throw new Error(
                "Login failed: API did not return an authentication token."
            );
        }

        // Save token before requesting user information
        localStorage.setItem("token", newToken);
        setToken(newToken);

        let userData = getUserFromResponse(response);

        // If login response has no user, get user from /auth/me
        if (!userData || !userData.id) {
            const userResponse = await api.get("/auth/me");
            userData =
            getUserFromResponse(userResponse);
            }

            if (!userData || !userData.id) {
                throw new Error(
                    "Login succeeded but valid user information was not returned."
                );
            }

            localStorage.setItem(
                "user",
                JSON.stringify(userData)
            );

            setUser(userData);

            return userData;

        } catch (error) {
            console.error("LOGIN ERROR:", error);

            clearAuthentication();

            throw error;
        }
    };

    // Logout
    const logout = async () => {
      try {
          if (localStorage.getItem("token")) {
              await api.post("/auth/logout");
          }
      } catch (error) {
          console.error("Logout error:", error);
      } finally {
          clearAuthentication();
      }
  };

  // User role information
  const userRoles = getUserRoles(user);

  const userRole = userRoles.length > 0
      ? userRoles[0]
      : null;

  const value = {
      user: user,
      token: token,
      loading: loading,

      login: login,
      logout: logout,

      userRole: userRole,
      userRoles: userRoles,

      isAuthenticated: Boolean(token && user),

      isAdmin: userRoles.includes("admin"),
      isSupervisor: userRoles.includes("supervisor"),
      isHrOfficer: userRoles.includes("hr_officer"),
      isStudent: userRoles.includes("student")
  };

  return (
      <AuthContext.Provider value={value}>
          {children}
      </AuthContext.Provider>
  );
};
// Custom authentication hook
export const useAuth = () => {
  const context = useContext(AuthContext);

  if (!context) {
      throw new Error(
          "useAuth must be used inside AuthProvider"
      );
  }

  return context;
};