import axios from "axios";

const API = axios.create({
  baseURL: "http://localhost:8100",
});

export const getNationalCemeteries = async () => {
  const res = await API.get("/api/national-cemeteries", {
    params: {
      page: 1,
      per_page: 100,
    },
  });

  return res.data;
};