import React, { useState, useEffect, useRef } from "react";
import { createPortal } from 'react-dom';
import { Table } from "react-bootstrap";
import { FaSearch, FaStar } from "react-icons/fa";
import JSZip from "jszip";
import { saveAs } from "file-saver";
import "./EmployeeDashboard.css";
import { useNavigate, useLocation } from "react-router-dom";

// Files will be loaded from localStorage based on the logged-in user's assigned group

function EmployeeDashboard() {
  const [sidebarExpanded, setSidebarExpanded] = useState(false);
  const [selectedRows, setSelectedRows] = useState([]);
  const [emp, setEmp] = useState([]); // will hold files accessible to the employee
  const [permissionGranted, setPermissionGranted] = useState(true);
  const [userStatus, setUserStatus] = useState("loading"); // 'loading', 'needsDetails', 'pendingApproval', 'approved'
  const [query, setQuery] = useState("");
  const [filterType, setFilterType] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [loginEmailState, setLoginEmailState] = useState(
    localStorage.getItem('loginEmail') || 'guest'
  );
  // favoritesList: array of full file objects for the current user
  const [favoritesList, setFavoritesList] = useState([]);
  // favoritesIds: derived set for quick membership checks
  const [favoritesIds, setFavoritesIds] = useState(new Set());
  const [showFavourites, setShowFavourites] = useState(false);
  const [recentlyViewed, setRecentlyViewed] = useState([]);
  const [showRecentlyViewed, setShowRecentlyViewed] = useState(false);
  const [showDatePicker, setShowDatePicker] = useState(false);
  const dateRangeRef = useRef(null);
  const [showPreview, setShowPreview] = useState(false);
  const [previewFile, setPreviewFile] = useState(null);
  const [recentFilesList, setRecentFilesList] = useState([]);
  const [showProfileDropdown, setShowProfileDropdown] = useState(false);
  const profileDropdownRef = useRef(null);
  const navigate = useNavigate();
  const [groupNotifications, setGroupNotifications] = useState([]);
  const [activeGroupNotif, setActiveGroupNotif] = useState(null);
  const [showGroupNotifPopup, setShowGroupNotifPopup] = useState(false);
  const groupNotifRef = useRef(null);
  const bellRef = useRef(null);
  const [groupNotifPopupPos, setGroupNotifPopupPos] = useState(null);

  // Load per-user group notifications and listen for updates
  useEffect(() => {
    const email = localStorage.getItem('loginEmail') || loginEmailState || 'guest';
    try {
      const persisted = JSON.parse(localStorage.getItem(`groupNotifications_${email}`) || '[]') || [];
      setGroupNotifications(persisted);
    } catch (e) {
      setGroupNotifications([]);
    }

    const onStorage = (e) => {
      try {
        if (!e) return;
        if (e.key === `groupNotifications_${email}`) {
          const val = JSON.parse(e.newValue || '[]') || [];
          setGroupNotifications(val);
        }
        if (e.key === 'loginEmail') {
          const newEmail = e.newValue || 'guest';
          setLoginEmailState(newEmail);
          try {
            const v = JSON.parse(localStorage.getItem(`groupNotifications_${newEmail}`) || '[]') || [];
            setGroupNotifications(v);
          } catch (_) { setGroupNotifications([]); }
        }
      } catch (_) {}
    };

    const onGroupNotif = (ev) => {
      try {
        // When a new notification is forwarded, replace all existing notifications
        const email = localStorage.getItem('loginEmail') || loginEmailState || 'guest';
        const val = JSON.parse(localStorage.getItem(`groupNotifications_${email}`) || '[]') || [];
        setGroupNotifications(val);
      } catch (_) {}
    };

    window.addEventListener('storage', onStorage);
    window.addEventListener('groupNotification', onGroupNotif);
    return () => {
      window.removeEventListener('storage', onStorage);
      window.removeEventListener('groupNotification', onGroupNotif);
    };
  }, [loginEmailState]);

  // Helper functions and popup renderer for group notifications (declared at component scope)
  const markGroupNotificationRead = (notifId) => {
    try {
      const email = localStorage.getItem('loginEmail') || loginEmailState || 'guest';
      const key = `groupNotifications_${email}`;
      const persisted = JSON.parse(localStorage.getItem(key) || '[]') || [];
      const updated = persisted.map(n => n.id === notifId ? { ...n, read: true } : n);
      localStorage.setItem(key, JSON.stringify(updated));
      setGroupNotifications(updated);
    } catch (e) {
      // ignore
    }
  };

  const removeGroupNotification = (notifId) => {
    try {
      const email = localStorage.getItem('loginEmail') || loginEmailState || 'guest';
      const key = `groupNotifications_${email}`;
      // Remove the notification completely (clear all notifications)
      localStorage.setItem(key, JSON.stringify([]));
      setGroupNotifications([]);
      if (activeGroupNotif && activeGroupNotif.id === notifId) setActiveGroupNotif(null);
    } catch (e) {
      // ignore
    }
  };

  const handleOpenFromNotif = (file) => {
    try {
      // file may be a minimal object; try to resolve full file from storage by id
      let resolved = file;
      if (file && file.id) {
        const all = JSON.parse(localStorage.getItem('files') || '[]') || [];
        const found = all.find(f => f.id === file.id);
        if (found) resolved = found;
      }
      if (resolved) {
        setPreviewFile(resolved);
        setShowPreview(true);
        // Clear all notifications when a file is opened
        if (activeGroupNotif && activeGroupNotif.id) {
          try { removeGroupNotification(activeGroupNotif.id); } catch(_) {}
        }
      }
    } catch (e) {
      console.error(e);
    }
  };

  const renderGroupNotificationPopup = () => {
    if (!showGroupNotifPopup) return null;
    
    return createPortal(
      <div className="group-notif-overlay" style={{position:'fixed', inset:0, background:'rgba(0,0,0,0.35)', display:'flex', alignItems:'center', justifyContent:'center', zIndex:999999}}>
        <div ref={groupNotifRef} style={{ width: 'min(520px, 94%)', background: '#fff', borderRadius: 8, padding: 18, border: '2px solid #0074EB' }}>
          <h4 style={{ marginTop: 0 }}>Files forwarded to your group</h4>
          
          {groupNotifications.length === 0 ? (
            <div style={{ padding: 12, color: '#666' }}>No notifications available.</div>
          ) : (
            <>
              {groupNotifications.map((notif, idx) => (
                <div key={notif.id || idx} style={{ marginBottom: 16, padding: '12px', backgroundColor: '#f8f9fa', borderRadius: '6px', border: '1px solid #e9ecef' }}>
                  <div style={{ fontSize: 13, color: '#444', marginBottom: 8 }}>
                    Group: {notif.group || (Array.isArray(notif.folderPath) ? (notif.folderPath[0] && notif.folderPath[0].name) : (typeof notif.folderPath === 'string' ? notif.folderPath : 'Unknown'))}
                  </div>
                  <div style={{ fontSize: 13, color: '#444', marginBottom: 8 }}>
                    Sent: {notif.sentAt ? new Date(notif.sentAt).toLocaleString() : (notif.receivedAt ? new Date(notif.receivedAt).toLocaleString() : '')}
                  </div>
                  
                  {/* Files List */}
                  <div style={{ marginBottom: 16 }}>
                    <div style={{ fontWeight: 600, marginBottom: 8, color: '#495057' }}>Files:</div>
                    <div style={{ maxHeight: 200, overflow: 'auto', border: '1px solid #e9ecef', borderRadius: 6, backgroundColor: '#fff' }}>
                      {notif && Array.isArray(notif.files) && notif.files.length ? (
                        notif.files.map((f, index) => (
                          <div key={f.id || index} style={{ 
                            display: 'flex', 
                            justifyContent: 'space-between', 
                            padding: '8px 12px', 
                            borderBottom: index < notif.files.length - 1 ? '1px solid #f8f9fa' : 'none',
                            backgroundColor: index % 2 === 0 ? '#fff' : '#f8f9fa'
                          }}>
                            <div style={{ fontSize: 14, fontWeight: 500 }}>{f.title || f.name}</div>
                            <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                              <button 
                                onClick={() => { handleOpenFromNotif(f); }}
                                style={{ 
                                  padding: '4px 8px', 
                                  borderRadius: 4, 
                                  border: '1px solid #0074EB', 
                                  background: '#fff',
                                  color: '#0074EB',
                                  cursor: 'pointer',
                                  fontSize: '12px',
                                  fontWeight: 500
                                }}
                              >
                                Preview
                              </button>
                            </div>
                          </div>
                        ))
                      ) : (
                        <div style={{ padding: '8px 12px', color: '#666' }}>No file details available.</div>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </>
          )}

          {/* Action Buttons */}
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12, marginTop: 16 }}>
            <button 
              onClick={() => { 
                setShowGroupNotifPopup(false); 
                setActiveGroupNotif(null); 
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
              Close
            </button>
          </div>
        </div>
      </div>,
      document.body
    );
  };

  // Close group notification popup when clicking outside the popup or bell
  useEffect(() => {
    const onDocClick = (e) => {
      try {
        if (!showGroupNotifPopup) return;
        if (groupNotifRef.current && groupNotifRef.current.contains(e.target)) return;
        if (bellRef.current && bellRef.current.contains(e.target)) return;
        setShowGroupNotifPopup(false);
        setActiveGroupNotif(null);
      } catch (_) {}
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, [showGroupNotifPopup]);



  

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (dateRangeRef.current && !dateRangeRef.current.contains(e.target)) {
        setShowDatePicker(false);
      }
      if (
        profileDropdownRef.current &&
        !profileDropdownRef.current.contains(e.target)
      ) {
        setShowProfileDropdown(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);

  const handleLogout = () => {
    localStorage.removeItem("loginEmail");
    navigate("/login");
  };

  const handleProfilePage = () => {
    navigate("/employeeProfile");
  };

  useEffect(() => {
    const email = localStorage.getItem("loginEmail");
    if (!email) {
      setPermissionGranted(false);
      return;
    }

    const checkPermission = () => {
      try {
        // Check if user has been approved by admin and assigned to a group
        const userAccounts = JSON.parse(
          localStorage.getItem("userAccounts") || "{}"
        );
        const employeeDetails = JSON.parse(
          localStorage.getItem(`employeeDetails_${email}`) || "{}"
        );

        if (
          userAccounts[email] &&
          userAccounts[email].approvedByAdmin &&
          userAccounts[email].adminAssignedGroup
        ) {
          // User has been approved by admin and assigned to a group
          setPermissionGranted(true);
          setUserStatus("approved");
        } else if (Object.keys(employeeDetails).length === 0) {
          // User hasn't filled employee details yet
          setPermissionGranted(false);
          setUserStatus("needsDetails");
        } else {
          // User has filled details but not approved by admin yet
          setPermissionGranted(false);
          setUserStatus("pendingApproval");
        }
      } catch {
        setPermissionGranted(false);
        setUserStatus("needsDetails");
      }
    };

    // Initial check
    checkPermission();

    // Check every 30 seconds for permission updates
    const interval = setInterval(checkPermission, 30000);

    return () => clearInterval(interval);
  }, []);

  const location = useLocation();

  const sidebarItems = [
    {
      id: "dashboard",
      name: "Dashboard",
      icon: (
        <svg
          xmlns="http://www.w3.org/2000/svg"
          width="24"
          height="24"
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
      ),
      onClick: () => {
        navigate('/employeeDashboard');
      },
    },
    {
      id: "recent",
      name: "Recently Accessed",
      icon: (
        <svg
          xmlns="http://www.w3.org/2000/svg"
          width="24"
          height="24"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="lucide lucide-file-clock-icon lucide-file-clock"
        >
          <path d="M14 2v4a2 2 0 0 0 2 2h4" />
          <path d="M16 22h2a2 2 0 0 0 2-2V7l-5-5H6a2 2 0 0 0-2 2v3" />
          <path d="M8 14v2.2l1.6 1" />
          <circle cx="8" cy="16" r="6" />
        </svg>
      ),
      onClick: () => {
        navigate('/employeeDashboard/recent');
      },
    },
    {
      id: "favorites",
      name: "Favorites",
      icon: (
        <svg
          xmlns="http://www.w3.org/2000/svg"
          width="24"
          height="24"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="lucide lucide-star-icon lucide-star"
        >
          <path d="M11.525 2.295a.53.53 0 0 1 .95 0l2.31 4.679a2.123 2.123 0 0 0 1.595 1.16l5.166.756a.53.53 0 0 1 .294.904l-3.736 3.638a2.123 2.123 0 0 0-.611 1.878l.882 5.14a.53.53 0 0 1-.771.56l-4.618-2.428a2.122 2.122 0 0 0-1.973 0L6.396 21.01a.53.53 0 0 1-.77-.56l.881-5.139a2.122 2.122 0 0 0-.611-1.879L2.16 9.795a.53.53 0 0 1 .294-.906l5.165-.755a2.122 2.122 0 0 0 1.597-1.16z" />
        </svg>
      ),
      onClick: () => {
        navigate('/employeeDashboard/favorites');
      },
    },
  ];

  const pathname = location.pathname || '';
  const activeKey = pathname.endsWith('/recent')
    ? 'recent'
    : pathname.endsWith('/favorites')
    ? 'favorites'
    : 'dashboard';

  const handleSelectAll = (e) => {
    if (e.target.checked) {
      setSelectedRows(emp.map((i) => i.id));
    } else {
      setSelectedRows([]);
    }
  };

  const handleSelectRow = (id) => {
    if (selectedRows.includes(id)) {
      setSelectedRows(selectedRows.filter((rowId) => rowId !== id));
    } else {
      setSelectedRows([...selectedRows, id]);
    }
  };

  const isSelectAll = selectedRows.length === emp.length;

  const parseDmy = (dmy) => {
    const [d, m, y] = dmy.split("/").map(Number);
    return new Date(y, (m || 1) - 1, d || 1, 0, 0, 0, 0);
  };
  const parseIsoLocal = (iso) => {
    const [y, m, d] = iso.split("-").map(Number);
    return new Date(y, (m || 1) - 1, d || 1, 0, 0, 0, 0);
  };

  // helpers to work with nested folders stored in localStorage
  const buildNestedFolders = (flat) => {
    if (!Array.isArray(flat)) return [];
    if (flat.length && flat.some((it) => Array.isArray(it.subfolders) && it.subfolders.some((sf) => typeof sf === 'object'))) return flat;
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

  const findFolderByName = (nodes, name) => {
    if (!nodes) return null;
    for (let i = 0; i < nodes.length; i++) {
      const n = nodes[i];
      if (n.name === name) return n;
      const found = findFolderByName(n.subfolders || [], name);
      if (found) return found;
    }
    return null;
  };

  const findFolderById = (nodes, id) => {
    if (!nodes) return null;
    for (let i = 0; i < nodes.length; i++) {
      const n = nodes[i];
      if (n.id === id) return n;
      const found = findFolderById(n.subfolders || [], id);
      if (found) return found;
    }
    return null;
  };

  const collectAllFolderIds = (nodes) => {
    const ids = [];
    const walk = (n) => {
      ids.push(n.id);
      (n.subfolders || []).forEach(walk);
    };
    (nodes || []).forEach(walk);
    return ids;
  };

  const buildPathForFolderId = (nodes, targetId) => {
    const path = [];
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

  // Load accessible files for logged-in employee based on adminAssignedGroup
  useEffect(() => {
    try {
      const email = localStorage.getItem('loginEmail');
      if (!email) return;
      const details = JSON.parse(localStorage.getItem(`employeeDetails_${email}`) || '{}') || {};
      const assignedGroup = details.adminAssignedGroup;
      if (!assignedGroup) {
        setEmp([]);
        return;
      }
      const rawFolders = JSON.parse(localStorage.getItem('filesFolders') || '[]') || [];
      const nested = buildNestedFolders(rawFolders);
      const groupFolder = findFolderByName(nested, assignedGroup);
      if (!groupFolder) {
        setEmp([]);
        return;
      }
      const folderIds = collectAllFolderIds([groupFolder]);
      const allFiles = JSON.parse(localStorage.getItem('files') || '[]') || [];
      const filesForGroup = allFiles.filter(f => folderIds.includes(f.folderId));
      // enrich with path and date/size formatting
      const enriched = filesForGroup.map(f => {
        const path = buildPathForFolderId(nested, f.folderId || null) || [];
        return { ...f, path };
      });
      setEmp(enriched);
    } catch (e) {
      console.error(e);
      setEmp([]);
    }
  }, [permissionGranted]);

  const filteredData = permissionGranted
    ? emp.filter((i) => {
        const search = query.toLowerCase();
        const id3 = String(i.id).padStart(3, "0");
        const name = (i.name || i.title || '').toLowerCase();
        const matchesSearch = name.includes(search) || id3.includes(search);

        const type = (i.name || '').split('.').pop().toUpperCase() || '';
        const matchesType = filterType ? type === filterType : true;

        const itemDate = i.uploadedAt ? new Date(i.uploadedAt) : null;
        const fromDate = dateFrom ? parseIsoLocal(dateFrom) : null;
        const toDate = dateTo ? parseIsoLocal(dateTo) : null;
        const toDateEnd = toDate
          ? new Date(
              toDate.getFullYear(),
              toDate.getMonth(),
              toDate.getDate(),
              23,
              59,
              59,
              999
            )
          : null;

        const fromOk = fromDate && itemDate ? itemDate.getTime() >= fromDate.getTime() : true;
        const toOk = toDateEnd && itemDate ? itemDate.getTime() <= toDateEnd.getTime() : true;

  const matchesFavourites = activeKey === 'favorites' ? favoritesIds.has(i.id) : true;
        const matchesRecentlyViewed = activeKey === 'recent' ? recentlyViewed.includes(i.id) : true;

        return matchesSearch && matchesType && fromOk && toOk && matchesFavourites && matchesRecentlyViewed;
      })
    : [];

  const handleExportAll = async () => {
    const zip = new JSZip();
    for (const file of emp) {
      const response = await fetch(file.fileUrl);
      if (file.fileUrl) {
        const blob = await response.blob();
        zip.file(file.title + "." + file.type.toLowerCase(), blob);
      }
    }
    const content = await zip.generateAsync({ type: "blob" });
    saveAs(content, "All_Files.zip");
  };

  const handleDownload = async (file) => {
    const response = await fetch(file.fileUrl);
    const blob = await response.blob();
    saveAs(blob, `${file.title}.${file.type.toLowerCase()}`);
  };

  const handlePreview = (file) => {
    if (!file) return;
    // open in-app preview modal
    setPreviewFile(file);
    setShowPreview(true);

    // persist to per-user recent files map
    try {
      const email = localStorage.getItem('loginEmail') || loginEmailState || 'guest';
      const raw = localStorage.getItem('recentFilesMap') || '{}';
      const map = JSON.parse(raw) || {};
      const existing = Array.isArray(map[email]) ? map[email] : [];
      // remove any previous entry for this id
      const filtered = existing.filter((f) => f.id !== file.id);
      const entry = { ...file, accessedAt: new Date().toISOString() };
      const next = [entry, ...filtered].slice(0, 20); // keep last 20
      map[email] = next;
      localStorage.setItem('recentFilesMap', JSON.stringify(map));
      setRecentFilesList(next);
      setRecentlyViewed(next.map((f) => f.id));
    } catch (e) {
      console.error('Failed to persist recentFiles', e);
    }
  };

  // Persist recent files per-user using 'recentFilesMap' similar to favoritesMap
  useEffect(() => {
    const email = localStorage.getItem('loginEmail') || loginEmailState || 'guest';
    setLoginEmailState(email);
    try {
      const raw = localStorage.getItem('recentFilesMap') || '{}';
      const map = JSON.parse(raw) || {};
      const list = Array.isArray(map[email]) ? map[email] : [];
      setRecentFilesList(list);
      setRecentlyViewed(list.map((f) => f.id));
    } catch (e) {
      console.error('Failed to load recentFilesMap', e);
      setRecentFilesList([]);
    }

    const onStorage = (e) => {
      if (!e) return;
      if (e.key === 'recentFilesMap') {
        try {
          const map2 = JSON.parse(e.newValue || '{}') || {};
          const list2 = Array.isArray(map2[email]) ? map2[email] : [];
          setRecentFilesList(list2);
          setRecentlyViewed(list2.map((f) => f.id));
        } catch (err) {}
      }
      if (e.key === 'loginEmail') {
        const newEmail = e.newValue || 'guest';
        setLoginEmailState(newEmail);
        try {
          const map3 = JSON.parse(localStorage.getItem('recentFilesMap') || '{}') || {};
          const list3 = Array.isArray(map3[newEmail]) ? map3[newEmail] : [];
          setRecentFilesList(list3);
          setRecentlyViewed(list3.map((f) => f.id));
        } catch (err) {}
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const persistRecentFilesForEmail = (email, list) => {
    try {
      const map = JSON.parse(localStorage.getItem('recentFilesMap') || '{}') || {};
      map[email] = list;
      localStorage.setItem('recentFilesMap', JSON.stringify(map));
    } catch (e) {
      console.error('Failed to persist recentFilesMap', e);
    }
  };

  // New favorites implementation: per-user favorites stored as full file objects
  // in localStorage key 'favoritesMap' with shape { "user@example.com": [fileObj, ...] }
  useEffect(() => {
    const email = localStorage.getItem('loginEmail') || loginEmailState || 'guest';
    setLoginEmailState(email);
    try {
      const raw = localStorage.getItem('favoritesMap') || '{}';
      const map = JSON.parse(raw) || {};
      const list = Array.isArray(map[email]) ? map[email] : [];
      setFavoritesList(list);
      setFavoritesIds(new Set(list.map((f) => f.id)));
    } catch (e) {
      console.error('Failed to load favoritesMap', e);
      setFavoritesList([]);
      setFavoritesIds(new Set());
    }

    const onStorage = (e) => {
      if (!e) return;
      if (e.key === 'favoritesMap') {
        try {
          const map2 = JSON.parse(e.newValue || '{}') || {};
          const list2 = Array.isArray(map2[email]) ? map2[email] : [];
          setFavoritesList(list2);
          setFavoritesIds(new Set(list2.map((f) => f.id)));
        } catch (err) {
          /* ignore */
        }
      }
      if (e.key === 'loginEmail') {
        const newEmail = e.newValue || 'guest';
        setLoginEmailState(newEmail);
        try {
          const map3 = JSON.parse(localStorage.getItem('favoritesMap') || '{}') || {};
          const list3 = Array.isArray(map3[newEmail]) ? map3[newEmail] : [];
          setFavoritesList(list3);
          setFavoritesIds(new Set(list3.map((f) => f.id)));
        } catch (err) {
          /* ignore */
        }
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const persistFavoritesForEmail = (email, list) => {
    try {
      const map = JSON.parse(localStorage.getItem('favoritesMap') || '{}') || {};
      map[email] = list;
      localStorage.setItem('favoritesMap', JSON.stringify(map));
    } catch (e) {
      console.error('Failed to persist favoritesMap', e);
    }
  };

  // (legacy favoriteFiles persistence removed — favorites are stored in 'favoritesMap' now)

  const handleToggleFavourite = (file) => {
    const email = loginEmailState || localStorage.getItem('loginEmail') || 'guest';
    const exists = favoritesIds.has(file.id);
    const nextList = exists
      ? favoritesList.filter((f) => f.id !== file.id)
      : [file, ...favoritesList];

    setFavoritesList(nextList);
    setFavoritesIds(new Set(nextList.map((f) => f.id)));
    persistFavoritesForEmail(email, nextList);
  };

  // Render the preview overlay into document.body so it wins stacking contexts
  const renderPreview = () => {
    if (!showPreview || !previewFile) return null;
    return createPortal(
      <div className="preview-overlay" style={{position:'fixed',inset:0,background:'rgba(0,0,0,0.6)',display:'flex',alignItems:'center',justifyContent:'center',zIndex:999999}}>
        <div style={{width:'90%',height:'90%',background:'#fff',borderRadius:8,overflow:'hidden',position:'relative',border:'2px solid #0074EB'}}>
          <button onClick={() => setShowPreview(false)} style={{position:'absolute',right:12,top:12,zIndex:1000000}}>Close</button>
          <div style={{width:'100%',height:'100%',display:'flex',flexDirection:'column'}}>
            <div style={{padding:12,borderBottom:'1px solid #eee',fontWeight:600}}>{previewFile.title || previewFile.name}</div>
            <div style={{flex:1,overflow:'auto'}}>
              {previewFile.fileUrl ? (
                (previewFile.type || '').toLowerCase() === 'pdf' ? (
                  <iframe src={previewFile.fileUrl} title={previewFile.title || previewFile.name} style={{width:'100%',height:'100%',border:0}} />
                ) : (previewFile.type || '').toLowerCase().match(/png|jpg|jpeg|gif/) ? (
                  <img src={previewFile.fileUrl} alt={previewFile.title || previewFile.name} style={{maxWidth:'100%',maxHeight:'100%',display:'block',margin:'0 auto'}} />
                ) : (
                  <div style={{padding:20}}>
                    <p>Preview not available inline. <a href={previewFile.fileUrl} target="_blank" rel="noreferrer">Open in new tab</a></p>
                  </div>
                )
              ) : (
                <div style={{padding:20}}>No file URL available for preview.</div>
              )}
            </div>
          </div>
        </div>
      </div>,
      document.body
    );
  };

  // group notification UI removed per user request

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
            onClick={() => {
              try {
                const unread = (groupNotifications || []).filter(n => !n.read);
                const pick = unread.length ? unread[0] : (groupNotifications && groupNotifications[0]) ? groupNotifications[0] : null;
                setActiveGroupNotif(pick);
                setShowGroupNotifPopup(true);
              } catch(_) { 
                setShowGroupNotifPopup(true); 
              }
            }}
          >
            <path d="M10.268 21a2 2 0 0 0 3.464 0" />
            <path d="M3.262 15.326A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.673C19.41 13.956 18 12.499 18 8A6 6 0 0 0 6 8c0 4.499-1.411 5.956-2.738 7.326" />
          </svg>
          {/* unread badge - top-right of bell */}
          {(() => {
            try {
              const unread = (groupNotifications || []).filter((n) => !n.read).length;
              return unread > 0 ? (
                <span style={{ position: 'absolute', top: -6, right: -6, background: '#ff4444', color: '#fff', borderRadius: '50%', minWidth: 20, height: 20, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: 12, fontWeight: 700, padding: '0 6px' }}>{unread}</span>
              ) : null;
            } catch (_) { return null; }
          })()}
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
                    handleProfilePage();
                  }}
                >
                  Profile
                </div>
                <div
                  className="profile-item"
                  onClick={() => {
                    setShowProfileDropdown(false);
                    handleLogout();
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
          className={`sidebar${sidebarExpanded ? " expanded" : ""}`}
          onMouseEnter={() => setSidebarExpanded(true)}
          onMouseLeave={() => setSidebarExpanded(false)}
        >
          {sidebarItems.map((item) => (
            <div
              key={item.name}
              className={`icon-wrapper sidebar-item${
                activeKey === item.id ? " active" : ""
              }`}
              style={{
                display: "flex",
                alignItems: "center",
                cursor: "pointer",
              }}
              onClick={() => {
                item.onClick();
                setSidebarExpanded(false);
              }}
            >
              {item.icon}
              {sidebarExpanded && (
                <span className="sidebar-label">{item.name}</span>
              )}
            </div>
          ))}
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
              style={{ position: "relative", width: "280px", flexShrink: 0 }}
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
              <select
                className="filter-btn"
                value={filterType}
                onChange={(e) => setFilterType(e.target.value)}
              >
                <option value="">All Types</option>
                <option value="PDF">PDF</option>
                <option value="CSV">CSV</option>
                <option value="XLSX">XLSX</option>
              </select>

              <div className="daterange-toggle" ref={dateRangeRef}>
                <button
                  type="button"
                  className="filter-btn"
                  onClick={() => setShowDatePicker((v) => !v)}
                >
                  {dateFrom || dateTo
                    ? `${dateFrom || "…"} → ${dateTo || "…"}`
                    : "Date Range"}
                </button>
                {showDatePicker && (
                  <div
                    className="daterange-popover"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="dr-row">
                      <label>From</label>
                      <input
                        type="date"
                        value={dateFrom}
                        onChange={(e) => setDateFrom(e.target.value)}
                      />
                    </div>
                    <div className="dr-row">
                      <label>To</label>
                      <input
                        type="date"
                        value={dateTo}
                        onChange={(e) => setDateTo(e.target.value)}
                      />
                    </div>
                    <div className="dr-actions">
                      <button
                        type="button"
                        className="filter-btn"
                        onClick={() => setShowDatePicker(false)}
                      >
                        Apply
                      </button>
                      <button
                        type="button"
                        className="filter-btn"
                        onClick={() => {
                          setDateFrom("");
                          setDateTo("");
                          setShowDatePicker(false);
                        }}
                      >
                        Clear
                      </button>
                    </div>
                  </div>
                )}
              </div>

              <button className="filter-btn" onClick={handleExportAll}>
                Export
              </button>
            </div>
          </div>

          {!permissionGranted && (
            <div
              style={{
                padding: "40px 20px",
                textAlign: "center",
                color: "#b00",
                fontWeight: 600,
              }}
            >
              {userStatus === "needsDetails" && (
                <>
                  Please complete your employee details to access reports.{" "}
                  <button
                    onClick={() => navigate("/employeedetails")}
                    style={{
                      background: "#007bff",
                      color: "white",
                      border: "none",
                      padding: "8px 16px",
                      borderRadius: "4px",
                      cursor: "pointer",
                      marginLeft: "10px",
                    }}
                  >
                    Complete Details
                  </button>
                </>
              )}
              {userStatus === "pendingApproval" &&
                "Your employee details have been submitted. Please wait for admin approval to access reports."}
              {userStatus === "loading" && "Loading..."}
            </div>
          )}
          <div
            className="table-scroll"
            style={
              !permissionGranted
                ? {
                    filter: "blur(4px)",
                    pointerEvents: "none",
                    userSelect: "none",
                  }
                : {}
            }
          >
            <Table bordered hover className="employee-table">
              <thead>
                <tr style={{ backgroundColor: "lightblue" }}>
                  <th>
                    <input
                      type="checkbox"
                      checked={isSelectAll}
                      onChange={handleSelectAll}
                    />
                  </th>
                  <th style={{ width: '70px', maxWidth: '70px' }}>ID</th>
                  <th style={{ textAlign: 'center' }}>Title</th>
                  <th style={{ width: '80px', maxWidth: '80px' }}>Type</th>
                  <th style={{ width: '100px', maxWidth: '100px' }}>Date</th>
                  <th style={{ width: '90px', maxWidth: '90px' }}>Size</th>
                  <th style={{ width: '90px', maxWidth: '90px' }}>Download</th>
                  <th style={{ width: '90px', maxWidth: '90px' }}>Favourites</th>
                  <th style={{ width: '90px', maxWidth: '90px' }}>Preview</th>
                </tr>
              </thead>
              <tbody>
                {filteredData.map((i) => (
                  <tr key={i.id}>
                    <td>
                      <input
                        type="checkbox"
                        checked={selectedRows.includes(i.id)}
                        onChange={() => handleSelectRow(i.id)}
                      />
                    </td>
                    <td style={{ width: '70px', maxWidth: '70px' }}>{String(i.id).padStart(3, "0")}</td>
                    <td style={{ textAlign: 'center' }}>
                      <div style={{ display: 'block' }}>{i.name}</div>
                      <div style={{ fontSize: 12, color: '#666', marginTop: 4 }}>{(i.path || []).map(p => p.name).join(' \\ ')}</div>
                    </td>
                    <td style={{ width: '80px', maxWidth: '80px' }}>{(i.name || '').split('.').pop().toUpperCase()}</td>
                    <td style={{ width: '100px', maxWidth: '100px' }}>{i.uploadedAt ? new Date(i.uploadedAt).toLocaleDateString() : '-'}</td>
                    <td style={{ width: '90px', maxWidth: '90px' }}>{i.size ? (i.size/1024).toFixed(1) + ' KB' : '-'}</td>
                    <td style={{ width: '90px', maxWidth: '90px' }}>
                      <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="lucide lucide-arrow-big-down-dash-icon lucide-arrow-big-down-dash icon-hover-blue" onClick={() => handleDownload(i)} style={{ color: 'black', cursor: 'pointer' }}>
                        <path d="M15 11a1 1 0 0 0 1 1h2.939a1 1 0 0 1 .75 1.811l-6.835 6.836a1.207 1.207 0 0 1-1.707 0L4.31 13.81a1 1 0 0 1 .75-1.811H8a1 1 0 0 0 1-1V9a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1z" />
                        <path d="M9 4h6" />
                      </svg>
                    </td>
                    <td style={{ width: '90px', maxWidth: '90px' }}>
                      <FaStar
                        className="icon-hover-green"
                        style={{
                          color: favoritesIds.has(i.id) ? "gold" : "gray",
                          cursor: "pointer",
                        }}
                        onClick={() => handleToggleFavourite(i)}
                      />
                    </td>
                    <td style={{ width: '90px', maxWidth: '90px' }}>
                      <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="lucide lucide-eye-icon lucide-eye icon-hover-blue" onClick={() => handlePreview(i)} style={{ color: 'red', cursor: 'pointer' }}>
                        <path d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0" />
                        <circle cx="12" cy="12" r="3" />
                      </svg>
                    </td>
                  </tr>
                ))}
              </tbody>
            </Table>
            {renderPreview()}
            {renderGroupNotificationPopup()}
          </div>
        </div>
      </div>
    </div>
  );
}

// click-outside for group notif popup handled inside the component via effect


export default EmployeeDashboard;
