import React, { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { Button, Dropdown, Navbar, Table } from "react-bootstrap";
import { FaSearch, FaFolder } from "react-icons/fa";
import "./OpsDashboard.css";

const initialEmployees = [];

function OpsDashboard() {
  const [emp, setEmp] = useState(initialEmployees);
  const [selectedGroup, setSelectedGroup] = useState("");
  const [groups, setGroups] = useState([]);
  const [showProfileDropdown, setShowProfileDropdown] = useState(false);
  const profileDropdownRef = useRef(null);
  const [previewUser, setPreviewUser] = useState(null);
  const navigate = useNavigate();
  const [notifications, setNotifications] = useState([]);
  const [showNotifications, setShowNotifications] = useState(false);
  const [selectedNotif, setSelectedNotif] = useState(null);
  const [showNotifDetail, setShowNotifDetail] = useState(false);

  const handleForwardToGroup = (notif) => {
    if (!notif || !selectedGroup) return;
    try {
      // use selectedGroup from dropdown
      const mainGroup = selectedGroup.trim();
      if (!mainGroup) return;

      // helper: build nested folders from flat array
      const buildNestedFolders = (flat) => {
        if (!Array.isArray(flat)) return [];
        const map = new Map();
        flat.forEach(item => {
          const copy = { ...item };
          if (!copy.subfolders) copy.subfolders = [];
          if (!copy.files) copy.files = [];
          map.set(copy.id, copy);
        });
        const roots = [];
        map.forEach(item => {
          if (item.parentId) {
            const parent = map.get(item.parentId);
            if (parent) {
              parent.subfolders = parent.subfolders || [];
              parent.subfolders.push(item);
            } else roots.push(item);
          } else roots.push(item);
        });
        return roots;
      };

      // helper: build path array [{id,name}, ...] for a folderId
      const buildPathForFolderId = (nodes, targetId) => {
        const recurse = (n, stack) => {
          if (!n) return null;
          const newStack = [...stack, { id: n.id, name: n.name }];
          if (n.id === targetId) return newStack;
          for (let i = 0; i < (n.subfolders || []).length; i++) {
            const res = recurse(n.subfolders[i], newStack);
            if (res) return res;
          }
          return null;
        };
        for (let i = 0; i < (nodes || []).length; i++) {
          const r = recurse(nodes[i], []);
          if (r) return r;
        }
        return [];
      };

      // load folder structure and prepare nested tree
      let rawFolders = [];
      try {
        rawFolders = JSON.parse(localStorage.getItem('filesFolders') || '[]') || [];
      } catch (_) {
        rawFolders = [];
      }
      const nested = buildNestedFolders(rawFolders);

      // Forward all files in the notification to the selected group
      const entry = {
        id: `group-${Date.now()}-${Math.random().toString(36).slice(2,8)}`,
        group: mainGroup,
        files: notif.files || [],
        folderPath: notif.folderPath || '',
        sentAt: new Date().toISOString(),
      };
      
      // persist per-user so removals/read are per-user
      let forwardedCount = 0;
      try {
        const accountsRaw = localStorage.getItem('signedUpAccounts') || '[]';
        const accounts = JSON.parse(accountsRaw) || [];
        const members = accounts.filter(a => {
          try {
            const d = JSON.parse(localStorage.getItem(`employeeDetails_${a.email}`) || '{}') || {};
            return (d.adminAssignedGroup || '').toLowerCase() === (mainGroup || '').toLowerCase();
          } catch (_) { return false; }
        });
        members.forEach(m => {
          try {
            const key = `groupNotifications_${m.email}`;
            // Replace all existing notifications with only this new one
            localStorage.setItem(key, JSON.stringify([entry]));
            // dispatch event for live tabs
            window.dispatchEvent(new CustomEvent('groupNotification', { detail: entry }));
            forwardedCount++;
          } catch (_) {}
        });
      } catch (e) {
        // ignore
      }
      
      // remove this ops notification from the ops list and persist
      try {
        setNotifications((prev) => {
          const next = (prev || []).filter(n => n.id !== notif.id);
          try { localStorage.setItem('opsNotifications', JSON.stringify(next)); } catch (_) {}
          return next;
        });
      } catch (_) {}
      
      // close modal and reset state
      setShowNotifDetail(false);
      setSelectedNotif(null);
      setSelectedGroup('');
      
      // Show success message
      alert(`Successfully forwarded ${notif.files.length} file(s) to ${forwardedCount} employee(s) in ${mainGroup} group! Previous notifications have been replaced.`);
      
    } catch (e) {
      console.error('forward error', e);
      alert('Error forwarding files. Please try again.');
    }
  };
  const [query, setQuery] = useState("");
  const [sidebarExpanded, setSidebarExpanded] = useState(false);
  const notificationsRef = useRef(null);
  const bellRef = useRef(null);

  // Periodic refresh for employees and groups
  useEffect(() => {
    const refreshData = () => {
      // Load groups
      const storedGroups =
        JSON.parse(localStorage.getItem("groups") || "null") || [];
      setGroups(storedGroups);
      // Load employees
      const rawAccounts = localStorage.getItem("signedUpAccounts");
      const accounts = rawAccounts ? JSON.parse(rawAccounts) : [];
      const rows = [];
      const allowed = new Set(storedGroups.map((g) => g.name));
      accounts.forEach((acc, idx) => {
        const email = acc.email;
        let details = {};
        try {
          details =
            JSON.parse(
              localStorage.getItem(`employeeDetails_${email}`) || "null"
            ) || {};
        } catch {
          details = {};
        }
        const fullName =
          `${details.firstName || ""} ${details.lastName || ""}`.trim() ||
          email;
        const approvedGroup = details.adminAssignedGroup;
        if (!approvedGroup || !allowed.has(approvedGroup)) {
          return;
        }
          rows.push({
            id: details.employeeId || idx + 1,
            name: fullName,
            department: details.department || "-",
            group: approvedGroup,
            email,
          });
      });
      setEmp(rows);
    };
    refreshData();
    const interval = setInterval(refreshData, 10000);
    return () => clearInterval(interval);
  }, []);

  // Listen for immediate updates when an admin approves a user
  useEffect(() => {
    const onUserApproved = (e) => {
      try {
        const storedGroups =
          JSON.parse(localStorage.getItem("groups") || "null") || [];
        setGroups(storedGroups);
        // rebuild employee list immediately
        const rawAccounts = localStorage.getItem("signedUpAccounts");
        const accounts = rawAccounts ? JSON.parse(rawAccounts) : [];
        const rows = [];
        const allowed = new Set(storedGroups.map((g) => g.name));
        accounts.forEach((acc, idx) => {
          const email = acc.email;
          let details = {};
          try {
            details =
              JSON.parse(
                localStorage.getItem(`employeeDetails_${email}`) || "null"
              ) || {};
          } catch {
            details = {};
          }
          const fullName =
            `${details.firstName || ""} ${details.lastName || ""}`.trim() ||
            email;
          const approvedGroup = details.adminAssignedGroup;
          if (!approvedGroup || !allowed.has(approvedGroup)) {
            return;
          }
              rows.push({
                id: details.employeeId || idx + 1,
                name: fullName,
                department: details.department || "-",
                group: approvedGroup,
                email,
              });
        });
        setEmp(rows);
      } catch {
        // ignore
      }
    };
    window.addEventListener("userApproved", onUserApproved);
    return () => window.removeEventListener("userApproved", onUserApproved);
  }, []);

  useEffect(() => {
    const handleClickOutside = (e) => {
      try {
        if (
          profileDropdownRef.current &&
          !profileDropdownRef.current.contains(e.target)
        ) {
          setShowProfileDropdown(false);
        }
        // close notifications popup if click is outside both the popup and the bell
        if (
          notificationsRef.current &&
          !notificationsRef.current.contains(e.target) &&
          !(bellRef.current && bellRef.current.contains(e.target))
        ) {
          setShowNotifications(false);
        }
      } catch (_) {}
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Listen for fileAdded events dispatched by Admin when files are uploaded
  useEffect(() => {
    const onFileAdded = (e) => {
      try {
        const detail = e.detail || {};
        const entry = {
          id: `file-${Date.now()}-${Math.random().toString(36).slice(2,8)}`,
          files: detail.files || [],
          folderId: detail.folderId,
          folderPath: detail.folderPath || 'Unknown',
          receivedAt: new Date().toISOString(),
        };
        setNotifications((s) => {
          const next = [entry, ...s].slice(0, 50);
          try { localStorage.setItem('opsNotifications', JSON.stringify(next)); } catch (_) {}
          return next;
        });
        // auto-open the popup briefly
        setShowNotifications(true);
      } catch (err) {
        console.error('onFileAdded error', err);
      }
    };
    window.addEventListener('fileAdded', onFileAdded);
    // Load persisted opsNotifications
    try {
      const persisted = JSON.parse(localStorage.getItem('opsNotifications') || '[]') || [];
      if (persisted.length) setNotifications(persisted);
    } catch (_) {}
    return () => window.removeEventListener('fileAdded', onFileAdded);
  }, []);

  // selection and bulk-delete removed for Ops view

  const uniqueGroups = groups.map((g) => g.name);
  const addGroupNames = (() => {
    try {
      const raw = localStorage.getItem("groups");
      const arr = raw ? JSON.parse(raw) : [];
      // Define department names that should be excluded
      const departmentNames = ['hr', 'it', 'finance', 'marketing'];
      return arr
        .map((gg) => gg.name || gg)
        .filter((n) => {
          if (!n) return false;
          const lower = (n || "").toLowerCase();
          // Only include custom groups, exclude departments
          return !departmentNames.includes(lower);
        });
    } catch (_) {
      return [];
    }
  })();

  useEffect(() => {
    let storedGroups = [];
    try {
      storedGroups = JSON.parse(localStorage.getItem("groups") || "null") || [];
    } catch {
      storedGroups = [];
    }
    if (storedGroups.length) {
      storedGroups = storedGroups.filter((g) => {
        const n = (g.name || "").toLowerCase();
        return n !== "general" && n !== "unassigned";
      });
    }
    if (!storedGroups.length) {
      storedGroups = [
        { id: 1, name: "HR", users: 0 },
        { id: 2, name: "IT", users: 0 },
        { id: 3, name: "Finance", users: 0 },
        { id: 4, name: "Marketing", users: 0 },
      ];
    }
    try {
      const rawAccounts = localStorage.getItem("signedUpAccounts");
      const accounts = rawAccounts ? JSON.parse(rawAccounts) : [];
      const rows = [];
      const counts = {};
      const allowed = new Set(["HR", "IT", "Finance", "Marketing"]);
      accounts.forEach((acc, idx) => {
        const email = acc.email;
        let details = {};
        try {
          details =
            JSON.parse(
              localStorage.getItem(`employeeDetails_${email}`) || "null"
            ) || {};
        } catch {
          details = {};
        }
        const fullName =
          `${details.firstName || ""} ${details.lastName || ""}`.trim() ||
          email;
          let dept = details.department || "-";
        if (!dept || !allowed.has(dept)) {
          return;
        }
        rows.push({
          id: details.employeeId || idx + 1,
          name: fullName,
            department: dept,
            group: details.adminAssignedGroup || "-",
          email,
        });
        counts[dept] = (counts[dept] || 0) + 1;
      });
      let updatedGroups = [...storedGroups];
      Object.entries(counts).forEach(([dept, cnt]) => {
        const gi = updatedGroups.findIndex((g) => g.name === dept);
        if (gi === -1) {
          updatedGroups.push({
            id: updatedGroups.length
              ? Math.max(...updatedGroups.map((g) => g.id)) + 1
              : 1,
            name: dept,
            users: cnt,
          });
        } else {
          updatedGroups[gi] = { ...updatedGroups[gi], users: cnt };
        }
      });
      setEmp(rows);
      setGroups(updatedGroups);
      try {
        localStorage.setItem("groups", JSON.stringify(updatedGroups));
      } catch (_) {}
    } catch {
      setEmp([]);
      setGroups(storedGroups);
    }
  }, []);

  // Listen for group changes from Add Groups page
  useEffect(() => {
    const handleGroupsChanged = () => {
      try {
        const storedGroups = JSON.parse(localStorage.getItem("groups") || "null") || [];
        const filteredGroups = storedGroups.filter((g) => {
          const n = (g.name || "").toLowerCase();
          return n !== "general" && n !== "unassigned";
        });
        setGroups(filteredGroups);
      } catch (e) {
        console.error('Error updating groups:', e);
      }
    };

    // Listen for group creation events
    window.addEventListener('groupCreated', handleGroupsChanged);
    
    // Listen for localStorage changes (when groups are modified)
    const handleStorageChange = (e) => {
      if (e.key === 'groups') {
        handleGroupsChanged();
      }
    };
    window.addEventListener('storage', handleStorageChange);
    
    // Also refresh groups periodically to stay in sync
    const interval = setInterval(handleGroupsChanged, 5000);
    
    return () => {
      window.removeEventListener('groupCreated', handleGroupsChanged);
      window.removeEventListener('storage', handleStorageChange);
      clearInterval(interval);
    };
  }, []);

  const filteredData = emp.filter(
    (i) =>
      i.name.toLowerCase().includes(query.toLowerCase()) &&
      (selectedGroup === "" || i.group === selectedGroup)
  );

  return (
    <div className="main-bg">
      <div className="header container-fluid py-2 d-flex justify-content-between align-items-center">
        <div className="navbar-left d-flex align-items-center">
          <img
            src="logo.svg"
            alt="logo"
            className="navbar-logo-profile img-fluid"
          />
        </div>
        <div
          className="navbar-right d-flex align-items-center ms-auto"
          style={{ gap: "32px" }}
        >
          <div ref={bellRef} style={{ position: 'relative', display: 'inline-block' }}>
          <svg
            xmlns="http://www.w3.org/2000/svg"
            width="40"
            height="40"
            viewBox="0 0 24 24"
            fill="none"
            stroke="#0074EB"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="lucide lucide-bell-icon lucide-bell"
            onClick={() => setShowNotifications((v) => !v)}
          >
            <path d="M10.268 21a2 2 0 0 0 3.464 0" />
            <path d="M3.262 15.326A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.673C19.41 13.956 18 12.499 18 8A6 6 0 0 0 6 8c0 4.499-1.411 5.956-2.738 7.326" />
          </svg>
          {/* unread badge - top-right of bell */}
          {(() => {
            try {
              const unread = (notifications || []).filter((n) => !n.read).length;
              return unread > 0 ? (
                <span style={{ position: 'absolute', top: -6, right: -6, background: '#ff4444', color: '#fff', borderRadius: '50%', minWidth: 20, height: 20, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: 12, fontWeight: 700, padding: '0 6px' }}>{unread}</span>
              ) : null;
            } catch (_) { return null; }
          })()}

          {showNotifications && (
            <div ref={notificationsRef} className="notifications-popup" style={{ position: 'absolute', right: 56, top: 56, width: 360, background: '#fff', boxShadow: '0 6px 20px rgba(0,0,0,0.12)', borderRadius: 6, zIndex: 2000 }}>
              <div style={{ padding: 12, borderBottom: '1px solid #eee', fontWeight: 600 }}>Notifications ({notifications.length})</div>
              <div style={{ maxHeight: 320, overflow: 'auto' }}>
                {notifications.length === 0 ? (
                  <div style={{ padding: 12 }}>No notifications</div>
                ) : (
                  notifications.map((n, idx) => (
                    <div key={idx} style={{ padding: 12, borderBottom: '1px solid #f4f4f4', cursor: 'pointer' }} onClick={() => { setSelectedNotif(n); setShowNotifDetail(true); }}>
                      <div style={{ fontSize: 13, fontWeight: 600 }}>{n.files.length} file(s) added</div>
                      <div style={{ fontSize: 12, color: '#666', marginBottom: 6 }}>{n.folderPath}</div>
                      <div style={{ fontSize: 12 }}>
                        {n.files.map((f) => (
                          <div key={f.id} style={{ display: 'flex', justifyContent: 'space-between' }}>
                            <div>{f.name}</div>
                            <div style={{ color: '#666' }}>{(f.size/1024).toFixed(1)} KB</div>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* Notification detail modal */}
          {showNotifDetail && selectedNotif && (
            <div className="notif-detail-overlay" style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.35)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 2500 }} onClick={(e) => { if (e.target.classList && e.target.classList.contains('notif-detail-overlay')) { setShowNotifDetail(false); setSelectedNotif(null); setSelectedGroup(''); } }}>
              <div style={{ width: 'min(520px, 94%)', background: '#fff', borderRadius: 8, padding: 18, border: '2px solid #0074EB' }}>
                <h4 style={{ marginTop: 0 }}>Files added</h4>
                <div style={{ fontSize: 13, color: '#444', marginBottom: 8 }}>Folder: {selectedNotif.folderPath}</div>
                
                {/* Group Selection Dropdown */}
                <div style={{ marginBottom: 16, padding: '12px', backgroundColor: '#f8f9fa', borderRadius: '6px', border: '1px solid #e9ecef' }}>
                  <label htmlFor="group-select" style={{ fontWeight: 600, marginBottom: 8, display: 'block', color: '#495057' }}>Select group to forward files:</label>
                  <select 
                    id="group-select" 
                    value={selectedGroup} 
                    onChange={e => setSelectedGroup(e.target.value)} 
                    style={{ 
                      padding: '8px 12px', 
                      borderRadius: 4, 
                      border: '1px solid #0074EB',
                      width: '100%',
                      fontSize: '14px',
                      backgroundColor: '#fff'
                    }}
                  >
                    <option value="">-- Select a group --</option>
                    {(() => {
                      // Filter out departments and only show custom groups
                      const departmentNames = ['hr', 'it', 'finance', 'marketing'];
                      const customGroups = groups.filter(g => {
                        if (!g.name) return false;
                        const lower = g.name.toLowerCase();
                        return !departmentNames.includes(lower);
                      });
                      return customGroups.map(g => (
                        <option key={g.name} value={g.name}>{g.name}</option>
                      ));
                    })()}
                  </select>
                  {selectedGroup && (
                    <div style={{ marginTop: 8, fontSize: '12px', color: '#28a745', fontWeight: 500 }}>
                      ✓ Files will be forwarded to {selectedGroup} group employees
                    </div>
                  )}
                </div>

                {/* Files List */}
                <div style={{ marginBottom: 16 }}>
                  <div style={{ fontWeight: 600, marginBottom: 8, color: '#495057' }}>Files to forward:</div>
                  <div style={{ maxHeight: 200, overflow: 'auto', border: '1px solid #e9ecef', borderRadius: 6, backgroundColor: '#fff' }}>
                    {selectedNotif.files.map((f, index) => (
                      <div key={f.id} style={{ 
                        display: 'flex', 
                        justifyContent: 'space-between', 
                        padding: '8px 12px', 
                        borderBottom: index < selectedNotif.files.length - 1 ? '1px solid #f8f9fa' : 'none',
                        backgroundColor: index % 2 === 0 ? '#fff' : '#f8f9fa'
                      }}>
                        <div style={{ fontSize: 14, fontWeight: 500 }}>{f.name}</div>
                        <div style={{ color: '#666', fontSize: 13 }}>{(f.size/1024).toFixed(1)} KB</div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Action Buttons */}
                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12, marginTop: 16 }}>
                  <button 
                    onClick={() => { 
                      setShowNotifDetail(false); 
                      setSelectedNotif(null); 
                      setSelectedGroup(''); 
                    }} 
                    style={{ 
                      padding: '10px 16px', 
                      borderRadius: 6, 
                      border: '1px solid #6c757d', 
                      background: '#fff',
                      color: '#6c757d',
                      cursor: 'pointer',
                      fontWeight: 500
                    }}
                  >
                    Cancel
                  </button>
                  <button 
                    onClick={() => { handleForwardToGroup(selectedNotif); }} 
                    disabled={!selectedGroup} 
                    style={{ 
                      padding: '10px 16px', 
                      borderRadius: 6, 
                      border: 'none', 
                      background: selectedGroup ? '#0074EB' : '#6c757d', 
                      color: '#fff',
                      cursor: selectedGroup ? 'pointer' : 'not-allowed',
                      fontWeight: 500,
                      opacity: selectedGroup ? 1 : 0.6
                    }}
                  >
                    Forward to {selectedGroup || 'Group'}
                  </button>
                </div>
              </div>
            </div>
          )}
          </div>
          <div style={{ position: "relative" }} ref={profileDropdownRef}>
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="40"
              height="40"
              viewBox="0 0 24 24"
              fill="none"
              stroke="#0074EB"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="lucide lucide-circle-user-round-icon lucide-circle-user-round"
              onClick={() => setShowProfileDropdown((v) => !v)}
              style={{ cursor: "pointer" }}
            >
              <path d="M18 20a6 6 0 0 0-12 0" />
              <circle cx="12" cy="10" r="4" />
              <circle cx="12" cy="12" r="10" />
            </svg>
            {showProfileDropdown && (
              <div className="profile-dropdown" style={{ right: 0 }}>
                <div
                  className="profile-item"
                  onClick={() => {
                    setShowProfileDropdown(false);
                    navigate("/opsProfile");
                  }}
                >
                  Profile
                </div>
                <div
                  className="profile-item"
                  onClick={() => {
                    localStorage.removeItem("loginEmail");
                    localStorage.removeItem("isOps");
                    navigate("/login");
                  }}
                >
                  Logout
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="main-content">
        <div
          className={`sidebar ${sidebarExpanded ? "expanded" : ""}`}
          onMouseEnter={() => setSidebarExpanded(true)}
          onMouseLeave={() => setSidebarExpanded(false)}
        >
          <div
            className="sidebar-item active"
            title="Dashboard"
            aria-label="Dashboard"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="32"
              height="32"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="lucide lucide-layout-dashboard-icon lucide-layout-dashboard"
            >
              <rect width="7" height="9" x="3" y="3" rx="1" />
              <rect width="7" height="5" x="14" y="3" rx="1" />
              <rect width="7" height="9" x="14" y="12" rx="1" />
              <rect width="7" height="5" x="3" y="16" rx="1" />
            </svg>
            {sidebarExpanded && (
              <span className="sidebar-label">Dashboard</span>
            )}
          </div>
        </div>

        <div className="content-area">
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
              style={{
                position: "relative",
                width: "280px",
                flexShrink: 0,
              }}
            >
              <input
                type="text"
                placeholder="Search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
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

            <div
              className="filters-right"
              style={{
                display: "flex",
                alignItems: "center",
                gap: "12px",
                marginLeft: "auto",
              }}
            >
              <Dropdown className="group-dropdown">
                <Dropdown.Toggle variant="btn-primary">
                  {selectedGroup === "" ? "All Groups" : selectedGroup}
                </Dropdown.Toggle>
                <Dropdown.Menu>
                  <Dropdown.Item onClick={() => setSelectedGroup("")}>
                    All Groups
                  </Dropdown.Item>
                  {addGroupNames.map((g, idx) => (
                    <Dropdown.Item
                      key={idx}
                      onClick={() => setSelectedGroup(g)}
                    >
                      {g}
                    </Dropdown.Item>
                  ))}
                </Dropdown.Menu>
              </Dropdown>

              {/* bulk delete removed for Ops view */}
            </div>
          </div>

          <Table bordered hover className="employee-table" style={{ tableLayout: 'auto' }}>
            <colgroup>
              <col style={{ width: 'auto' }} />
              <col />
              <col style={{ width: '120px', minWidth: '90px' }} />
              <col style={{ width: '120px', minWidth: '90px' }} />
              <col style={{ width: '90px', minWidth: '70px' }} />
            </colgroup>
            <thead>
              <tr>
                {/* selection column removed */}
                <th>ID</th>
                <th>Name</th>
                <th style={{ width: '120px', minWidth: '90px' }}>Department</th>
                <th style={{ width: '120px', minWidth: '90px' }}>Group</th>
                <th style={{ width: '90px', minWidth: '70px' }}>Profile</th>
              </tr>
            </thead>
            <tbody>
              {filteredData.map((i) => (
                <tr key={i.id}>
                  {/* selection column removed */}
                  <td>{i.id}</td>
                  <td>{i.name}</td>
                  <td style={{ width: '120px', minWidth: '90px' }}>{i.department || '-'}</td>
                  <td style={{ width: '120px', minWidth: '90px' }}>{i.group}</td>
                  <td style={{ width: '90px', minWidth: '70px', textAlign: 'center' }}>
                    <svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="lucide lucide-id-card-icon lucide-id-card" onClick={() => setPreviewUser(i)} style={{ color: 'black', cursor: 'pointer' }}>
                      <path d="M16 10h2" />
                      <path d="M16 14h2" />
                      <path d="M6.17 15a3 3 0 0 1 5.66 0" />
                      <circle cx="9" cy="11" r="2" />
                      <rect x="2" y="5" width="20" height="14" rx="2" />
                    </svg>
                  </td>
                  {/* remove-user column removed for Ops view */}
                </tr>
              ))}
            </tbody>
          </Table>
        </div>
      </div>
      {previewUser && (
        <div
          className="profile-modal-overlay"
          onClick={(e) => {
            if (e.target.classList.contains("profile-modal-overlay")) {
              setPreviewUser(null);
            }
          }}
          style={{
            position: "fixed",
            top: 0,
            left: 0,
            width: "100vw",
            height: "100vh",
            background: "rgba(0,0,0,0.35)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 1500,
          }}
        >
          <div
            className="profile-modal"
            style={{
              background: "#fff",
              borderRadius: "16px",
              padding: "24px 28px",
              width: "min(460px, 90%)",
              boxShadow: "0 8px 32px rgba(0,0,0,0.15)",
              border: "2px solid #0074EB",
              position: "relative",
              fontFamily: "Segoe UI, Tahoma, Geneva, Verdana, sans-serif",
            }}
          >
            <button
              onClick={() => setPreviewUser(null)}
              style={{
                position: "absolute",
                top: "10px",
                right: "10px",
                border: "none",
                background: "#1976d2",
                color: "#fff",
                width: "32px",
                height: "32px",
                borderRadius: "50%",
                cursor: "pointer",
                fontSize: "18px",
                lineHeight: 1,
              }}
              aria-label="Close"
            >
              ✕
            </button>
            <h3 style={{ marginBottom: "1rem", color: "#1976d2" }}>
              Employee Profile
            </h3>
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                gap: "0.75rem",
              }}
            >
              <div>
                <strong>Name:</strong> {previewUser.name}
              </div>
              <div>
                <strong>Employee Id:</strong> {previewUser.id}
              </div>
              <div>
                <strong>Department:</strong> {previewUser.department || '-'}
              </div>
              <div>
                <strong>Group:</strong> {previewUser.group || '-'}
              </div>
              {previewUser.email && (
                <div>
                  <strong>Email:</strong> {previewUser.email}
                </div>
              )}
            </div>
            <div style={{ marginTop: "1.5rem", textAlign: "right" }}>
              <button
                onClick={() => setPreviewUser(null)}
                style={{
                  background: "#1976d2",
                  color: "#fff",
                  border: "none",
                  borderRadius: "8px",
                  padding: "8px 18px",
                  cursor: "pointer",
                  fontWeight: 600,
                }}
              >
                Close
              </button>
            </div>
            <p style={{ fontSize: "0.7rem", marginTop: "1rem", color: "#666" }}>
              (Click anywhere outside this box to close)
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

export default OpsDashboard;
