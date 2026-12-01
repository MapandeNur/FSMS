import axios from "axios";

const api = axios.create({
    baseURL: "http://127.0.0.1:8000/api/v1",
    headers: {
        Accept: "application/json",
        "Content-Type": "application/json"
    }
});

// Add authentication token to requests
api.interceptors.request.use(
    function (config) {
        const token = localStorage.getItem("token");

        if (token) {
            config.headers = config.headers || {};
            config.headers.Authorization = "Bearer " + token;
        }

        return config;
    },
    function (error) {
        return Promise.reject(error);
    }
);

export default api;