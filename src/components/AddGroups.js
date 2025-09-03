import React, { useState, useRef, useEffect } from "react";
import {
  FaBell,
  FaUserCircle,
  FaUsers,
  FaThLarge,
  FaSearch,
} from "react-icons/fa";
import TrashIcon from './TrashIcon';
import "./AddGroups.css";

function AddGroups({ embedded = false, groupsData, onGroupsChange }) {
  const [groups, setGroups] = useState([]);
  const [searchQuery, setSearchQuery] = useState("");

  const [newGroup, setNewGroup] = useState("");
  const [showForm, setShowForm] = useState(false);
  const modalRef = useRef(null);

  // Periodic refresh for groups
  useEffect(() => {
    const refreshGroups = () => {
      const stored = localStorage.getItem("groups");
      if (stored) {
        try {
          let parsed = JSON.parse(stored) || [];
          parsed = parsed.filter(
            (g) =>
              g.name &&
              !["general", "unassigned"].includes(g.name.toLowerCase())
          );
          setGroups(parsed);
        } catch {
          setGroups([]);
        }
      }
    };
    refreshGroups();
    const interval = setInterval(refreshGroups, 10000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    const onDown = (e) => {
      if (
        showForm &&
        modalRef.current &&
        !modalRef.current.contains(e.target)
      ) {
        setShowForm(false);
      }
    };
    if (showForm) document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [showForm]);

  useEffect(() => {
    if (groupsData) {
      const cleaned = groupsData.filter((g) => {
        const n = g.name.toLowerCase();
        return n !== "general" && n !== "unassigned";
      });
      setGroups(cleaned);
  // folder creation moved to Admin 'Files' view; AddGroups no longer writes filesFolders
      return;
    }
    const stored = localStorage.getItem("groups");
    if (stored) {
      try {
        let parsed = JSON.parse(stored) || [];
        parsed = parsed.filter(
          (g) =>
            g.name && !["general", "unassigned"].includes(g.name.toLowerCase())
        );
        localStorage.setItem("groups", JSON.stringify(parsed));
        setGroups(parsed);
  // folder creation moved to Admin 'Files' view; AddGroups no longer writes filesFolders
        if (parsed.length) return;
      } catch (_) {}
    }
    const defaultGroups = [
      { id: 1, name: "HR", users: 0 },
      { id: 2, name: "IT", users: 0 },
      { id: 3, name: "Finance", users: 0 },
      { id: 4, name: "Marketing", users: 0 },
    ];
    localStorage.setItem("groups", JSON.stringify(defaultGroups));
    setGroups(defaultGroups);
  // folder creation moved to Admin 'Files' view; AddGroups no longer writes filesFolders
  }, [groupsData]);

  // Listen for immediate updates when an admin approves a user
  useEffect(() => {
    const onUserApproved = (e) => {
      try {
        const stored = JSON.parse(localStorage.getItem("groups") || "[]") || [];
        const cleaned = stored.filter(
          (g) =>
            g.name && !["general", "unassigned"].includes(g.name.toLowerCase())
        );
        setGroups(cleaned);
      } catch {
        // ignore
      }
    };
    window.addEventListener("userApproved", onUserApproved);
    return () => window.removeEventListener("userApproved", onUserApproved);
  }, []);


  const handleAddGroup = () => {
    if (newGroup.trim() === "") return;
    const trimmed = newGroup.trim();
    if (trimmed.toLowerCase() === "general") {
      setNewGroup("");
      setShowForm(false);
      return;
    }
    if (groups.some((g) => g.name.toLowerCase() === trimmed.toLowerCase())) {
      setNewGroup("");
      setShowForm(false);
      return;
    }
    const newEntry = {
      id: groups.length ? Math.max(...groups.map((g) => g.id)) + 1 : 1,
      name: trimmed,
      users: 0,
    };
    const updated = [...groups, newEntry];
    setGroups(updated);
      try {
        localStorage.setItem("groups", JSON.stringify(updated));
      } catch (_) {}
    if (onGroupsChange) onGroupsChange(updated);
    
    // Dispatch event to notify AdminDashboard that a new group was created
    // This will trigger folder creation for the new group (only for custom groups, not departments)
    window.dispatchEvent(new CustomEvent('groupCreated', { detail: { group: newEntry } }));
    
    setNewGroup("");
    setShowForm(false);
  };

  const workspace = (
    <div className={embedded ? "groups-embed" : "workspace"}>
      <div className="workspace-header">
        <h2>Create Groups</h2>
      </div>
      <div
        className="search-filter-container"
        style={{
          display: "flex",
          alignItems: "center",
          gap: "16px",
          justifyContent: "space-between",
        }}
      >
        <div
          className="search-left"
          style={{ position: "relative", width: "280px", flexShrink: 0 }}
        >
          <input
            type="text"
            placeholder="Search Group"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            style={{
              paddingLeft: "35px",
              width: "100%",
              height: "35px",
              borderRadius: "5px",
              border: "1px solid #0d6efd",
            }}
          />
          <FaSearch
            style={{
              position: "absolute",
              left: "10px",
              top: "50%",
              transform: "translateY(-50%)",
              color: "#888",
            }}
          />
        </div>
  </div>
      <table className="group-table">
        <thead>
          <tr>
            <th>Name</th>
            <th>No. of Users</th>
          </tr>
        </thead>
        <tbody>
          {groups
            .filter((g) =>
              // filter by search query
              g.name.toLowerCase().includes(searchQuery.toLowerCase())
            )
            // hide common department names so the page only shows custom groups
            .filter((g) => {
              const skip = ["hr", "it", "finance", "marketing"];
              return !skip.includes((g.name || "").toLowerCase());
            })
            .map((group) => (
              <tr key={group.id}>
                <td>
                  <FaUsers style={{ color: "#4da6ff" }} /> {group.name}
                </td>
                <td>
                  <FaUsers style={{ color: "#4da6ff" }} /> {group.users}
                </td>
                {/* action column removed */}
              </tr>
            ))}
        </tbody>
      </table>
      
  {/* Folders are displayed in the Admin Files view; removed from AddGroups */}
      <div className="add-group">
        <button className="add-btn" onClick={() => setShowForm(true)}>
          Add New Group +
        </button>
      </div>
      {showForm && (
        <div className="add-group-modal-overlay">
          <div className="add-group-modal" ref={modalRef}>
            <h3 className="agm-title">Add New Group</h3>
            <div className="agm-body">
              <div className="agm-field">
                <label>Group Name</label>
                <input
                  type="text"
                  placeholder="Enter group name"
                  value={newGroup}
                  onChange={(e) => setNewGroup(e.target.value)}
                  autoFocus
                />
              </div>
              {/* Add Employees field removed as requested */}
            </div>
            <div className="agm-actions">
              <button
                type="button"
                className="submit-btn"
                onClick={handleAddGroup}
                disabled={!newGroup.trim()}
              >
                Add
              </button>
              <button
                type="button"
                className="cancel-btn"
                onClick={() => setShowForm(false)}
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );

  if (embedded) return workspace;

  return (
    <div className="dashboard">
      <nav className="navbar">
        <div className="logo">
          <img
            src="logo.svg"
            alt="Logo"
          />
        </div>
        <div className="nav-icons">
          <FaBell size={22} className="nav-icon" />
          <FaUserCircle size={25} className="nav-icon" />
        </div>
      </nav>
      <div className="main-content">
        <div className="sidebar">
          <FaThLarge size={30} className="sidebar-icon" />
          <FaUsers size={30} className="sidebar-icon" />
        </div>
        {workspace}
      </div>
    </div>
  );
}

export default AddGroups;
