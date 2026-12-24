import React from "react";
import { createRoot } from "react-dom/client";
import AdminApp from "./AdminApp";
import "./styles.css";
import "./admin.css";

const root = document.getElementById("root");
if (!root) throw new Error("Missing admin application root element");

createRoot(root).render(
  <React.StrictMode>
    <AdminApp />
  </React.StrictMode>,
);
