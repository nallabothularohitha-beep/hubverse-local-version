import React from "react";
import { Outlet } from "react-router-dom";
import AdminNavbar from "../AdminNavbar/AdminNavbar";
import AdminBottomNav from "../AdminNavbar/AdminBottomNav";
import "./AdminLayout.css";

const AdminLayout = () => {
  return (
    <div className="admin-layout-shell">
      <AdminNavbar />
      <div className="admin-layout-content">
        <Outlet />
      </div>
      <AdminBottomNav />
    </div>
  );
};

export default AdminLayout;
