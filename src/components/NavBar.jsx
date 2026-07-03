// =============================================
// NAVBAR COMPONENT
// =============================================
// Shows app title and a logout button.
// onLogout is called when user clicks logout.
// =============================================

import { signOut } from "firebase/auth"
import { auth } from "../firebase"

function NavBar({ onLogout }) {
  const handleLogout = async () => {
    await signOut(auth)
    onLogout()
  }

  return (
    <nav className="navbar">
      <div className="navbar-left">
        <span className="navbar-icon" style={{ display: "inline-flex", alignItems: "center" }}>
          <svg viewBox="0 0 24 24" width="26" height="26" fill="currentColor">
            <path d="M18 11V5c0-1.66-1.34-3-3-3H9C7.34 2 6 3.34 6 5v6c-.55 0-1 .45-1 1v5c0 1.1.9 2 2 2v1c0 .55.45 1 1 1h1c.55 0 1-.45 1-1v-1h4v1c0 .55.45 1 1 1h1c.55 0 1-.45 1-1v-1c1.1 0 2-.9 2-2v-5c0-.55-.45-1-1-1zm-2 6H8v-2h8v2zm0-4H8V5h8v8z"/>
          </svg>
        </span>
        <span className="navbar-title">Bus Tracker</span>
      </div>
      <button className="logout-btn" onClick={handleLogout}>
        Logout
      </button>
    </nav>
  )
}

export default NavBar
