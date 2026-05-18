import axios from "axios";

const API = axios.create({
  baseURL: "http://localhost:8100/api",
});

// 🔹 목록 조회
export const getRooms = () => API.get("/memorial-rooms");

// 🔹 생성
export const createRoom = (data) =>
  API.post("/memorial-rooms", data);

// 🔹 삭제
export const deleteRoom = (id) =>
  API.delete(`/memorial-rooms/${id}`);