import React from "react";
import HeadAdminNav from "./HeadAdminNav";
import Profile from "../Profile/Profile";
import "./HeadAdmin.css";

export default function HeadAdminProfileWrapper() {
  return (
    <div className="ha-dashboard-page" style={{ minHeight: "100vh" }}>
      <HeadAdminNav />
      <div style={{ paddingTop: "var(--ha-nav-h, 72px)" }}>
        <Profile />
      </div>
    </div>
  );
}
