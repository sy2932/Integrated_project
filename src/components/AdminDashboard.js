import React, { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { Button, Dropdown, Navbar, Table } from "react-bootstrap";
import {
  FaSearch,
  FaFolder,
} from "react-icons/fa";
import TrashIcon from './TrashIcon';
import "./AdminDashboard.css";
import AddGroups from "./AddGroups";
import { FolderClosedIcon, FolderOpenIcon } from './FolderIcons';

const initialEmployees = [];

function AdminDashboard() {
  const [selectedRows, setSelectedRows] = useState([]);
  const [emp, setEmp] = useState(initialEmployees);
  const [query, setQuery] = useState("");
  const [selectedGroup, setSelectedGroup] = useState("");
  const [refreshTrigger, setRefreshTrigger] = useState(0);
  const [groups, setGroups] = useState([
    { id: 1, name: "Wealth Compliance", users: 0 },
    { id: 2, name: "Wealth User admin", users: 0 },
  ]);
  const [activeView, setActiveView] = useState("users");
  const [showProfileDropdown, setShowProfileDropdown] = useState(false);
  const profileDropdownRef = useRef(null);
  const [sidebarExpanded, setSidebarExpanded] = useState(false);
  const [previewUser, setPreviewUser] = useState(null);
  const [notifications, setNotifications] = useState([]);
  const [showNotifications, setShowNotifications] = useState(false);
  const [showApprovalModal, setShowApprovalModal] = useState(false);
  const [pendingUser, setPendingUser] = useState(null);
  const notificationRef = useRef(null);
  const [folders, setFolders] = useState([]);
  const [selectedFolder, setSelectedFolder] = useState(null);
  const fileInputRef = React.useRef(null);
  const navigate = useNavigate();

  // Normalize a flat filesFolders array into nested structure
  const buildNestedFolders = (flat) => {
    if (!Array.isArray(flat)) return [];
    // If already nested (subfolders are objects), return as-is
    if (
      Array.isArray(flat) &&
      flat.length &&
      flat.some((it) => Array.isArray(it.subfolders) && it.subfolders.some((sf) => typeof sf === 'object'))
    ) {
      return flat;
    }
    const map = new Map();
    flat.forEach(item => {
      const copy = { ...item };
      // ensure arrays
      if (!copy.subfolders) copy.subfolders = [];
      if (!copy.files) copy.files = [];
      map.set(copy.id, copy);
    });
    const roots = [];
    map.forEach((item) => {
      if (item.parentId) {
        const parent = map.get(item.parentId);
        if (parent) {
          parent.subfolders = parent.subfolders || [];
          parent.subfolders.push(item);
        } else {
          roots.push(item);
        }
      } else {
        roots.push(item);
      }
    });
    return roots;
  };

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (
        profileDropdownRef.current &&
        !profileDropdownRef.current.contains(e.target)
      ) {
        setShowProfileDropdown(false);
      }
      if (
        notificationRef.current &&
        !notificationRef.current.contains(e.target)
      ) {
        setShowNotifications(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // load folders and listen for updates
  useEffect(() => {
    const buildNestedFolders = (flat) => {
      if (!Array.isArray(flat)) return [];
      // If already nested (subfolders are objects), return as-is
      // Scan all roots: if any subfolders array contains an object, assume nested format
      if (
        Array.isArray(flat) &&
        flat.length &&
        flat.some((it) => Array.isArray(it.subfolders) && it.subfolders.some((sf) => typeof sf === 'object'))
      ) {
        return flat;
      }
      const map = new Map();
      flat.forEach(item => {
        const copy = { ...item };
        // ensure arrays
        if (!copy.subfolders) copy.subfolders = [];
        if (!copy.files) copy.files = [];
        map.set(copy.id, copy);
      });
      const roots = [];
      map.forEach((item) => {
        if (item.parentId) {
          const parent = map.get(item.parentId);
          if (parent) {
            parent.subfolders = parent.subfolders || [];
            parent.subfolders.push(item);
          } else {
            roots.push(item);
          }
        } else {
          roots.push(item);
        }
      });
      return roots;
    };

    const loadFolders = () => {
      try {
        const raw = JSON.parse(localStorage.getItem('filesFolders') || '[]') || [];
        const nested = buildNestedFolders(raw);
        // if we transformed a flat list into nested, persist the normalized form
        if (JSON.stringify(raw) !== JSON.stringify(nested)) {
          try { localStorage.setItem('filesFolders', JSON.stringify(nested)); } catch (e) {}
        }
        setFolders(nested);
      } catch (e) { setFolders([]); }
    };

    loadFolders();
    const onFoldersUpdated = () => loadFolders();
    window.addEventListener('foldersUpdated', onFoldersUpdated);
    return () => window.removeEventListener('foldersUpdated', onFoldersUpdated);
  }, []);

  const handleSelectAll = (e) => {
    if (e.target.checked) {
      setSelectedRows(emp.map((i) => i.id));
    } else {
      setSelectedRows([]);
    }
  };

  const handleSelectrow = (id) => {
    if (selectedRows.includes(id)) {
      setSelectedRows(selectedRows.filter((rowId) => rowId !== id));
    } else {
      setSelectedRows([...selectedRows, id]);
    }
  };

  const removeUser = (id) => {
    setEmp(emp.filter((i) => i.id !== id));
    setSelectedRows(selectedRows.filter((rowId) => rowId !== id));
  };

  const isSelectAll = selectedRows.length === emp.length;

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
        { id: 1, name: "Wealth Compliance", users: 0 },
        { id: 2, name: "Wealth User admin", users: 0 },
      ];
    }
    try {
      const rawAccounts = localStorage.getItem("signedUpAccounts");
      const accounts = rawAccounts ? JSON.parse(rawAccounts) : [];
      const rows = [];
      const counts = {};
      const allowed = new Set(["Wealth Compliance", "Wealth User admin"]);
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

        // Only show users that have been approved and assigned to a group by admin
        const approvedGroup = details.adminAssignedGroup;
        if (!approvedGroup || !allowed.has(approvedGroup)) {
          return; // Skip users not approved or assigned by admin
        }

        rows.push({
          id: details.employeeId || idx + 1,
          name: fullName,
          group: approvedGroup,
          email,
        });
        counts[approvedGroup] = (counts[approvedGroup] || 0) + 1;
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
  }, [refreshTrigger]);

  // Ensure folders exist only for custom groups (not departments)
  useEffect(() => {
    try {
      const groupsNow = JSON.parse(localStorage.getItem('groups') || '[]') || [];
      const folders = JSON.parse(localStorage.getItem('filesFolders') || '[]') || [];
      let changed = false;
      
      // Define department names that should not have folders
      const departmentNames = ['hr', 'it', 'finance', 'marketing'];
      
      // Remove any existing department folders and their associated files
      const filteredFolders = folders.filter(f => {
        const isDepartment = departmentNames.includes(f.name.toLowerCase());
        if (isDepartment) {
          changed = true; // Mark as changed since we're removing folders
          
          // Also remove files associated with this department folder
          try {
            const files = JSON.parse(localStorage.getItem('files') || '[]') || [];
            const updatedFiles = files.filter(file => file.folderId !== f.id);
            localStorage.setItem('files', JSON.stringify(updatedFiles));
          } catch (e) {
            console.error('Error removing files for department folder:', e);
          }
          
          return false; // Remove this folder
        }
        return true; // Keep this folder
      });
      
      // Create folders only for custom groups (not departments)
      groupsNow.forEach((g) => {
        if (!g.name) return;
        const n = g.name.toString();
        
        // Skip department names
        if (departmentNames.includes(n.toLowerCase())) return;
        
        if (!filteredFolders.find((f) => f.name === n)) {
          filteredFolders.push({ 
            id: filteredFolders.length ? Math.max(...filteredFolders.map(x=>x.id)) + 1 : 1, 
            name: n, 
            createdAt: new Date().toISOString() 
          });
          changed = true;
        }
      });
      
      if (changed) {
        localStorage.setItem('filesFolders', JSON.stringify(filteredFolders));
        window.dispatchEvent(new CustomEvent('foldersUpdated'));
        setFolders(filteredFolders);
      }
    } catch (e) {
      console.error('Error managing folders:', e);
    }
  }, [groups, refreshTrigger]);

  // Also ensure folders are created when the Files view is opened
  useEffect(() => {
    if (activeView !== 'files') return;
    try {
      const groupsNow = JSON.parse(localStorage.getItem('groups') || '[]') || [];
      const foldersNow = JSON.parse(localStorage.getItem('filesFolders') || '[]') || [];
      let changed = false;
      
      // Define department names that should not have folders
      const departmentNames = ['hr', 'it', 'finance', 'marketing'];
      
      // Remove any existing department folders and their associated files
      const filteredFolders = foldersNow.filter(f => {
        const isDepartment = departmentNames.includes(f.name.toLowerCase());
        if (isDepartment) {
          changed = true; // Mark as changed since we're removing folders
          
          // Also remove files associated with this department folder
          try {
            const files = JSON.parse(localStorage.getItem('files') || '[]') || [];
            const updatedFiles = files.filter(file => file.folderId !== f.id);
            localStorage.setItem('files', JSON.stringify(updatedFiles));
          } catch (e) {
            console.error('Error removing files for department folder:', e);
          }
          
          return false; // Remove this folder
        }
        return true; // Keep this folder
      });
      
      // Create folders only for custom groups (not departments)
      groupsNow.forEach((g) => {
        if (!g || !g.name) return;
        const n = g.name.toString();
        
        // Skip department names
        if (departmentNames.includes(n.toLowerCase())) return;
        
        if (!filteredFolders.find((f) => f.name === n)) {
          filteredFolders.push({ 
            id: filteredFolders.length ? Math.max(...filteredFolders.map(x=>x.id)) + 1 : 1, 
            name: n, 
            createdAt: new Date().toISOString() 
          });
          changed = true;
        }
      });
      
      if (changed) {
        localStorage.setItem('filesFolders', JSON.stringify(filteredFolders));
        window.dispatchEvent(new CustomEvent('foldersUpdated'));
        setFolders(filteredFolders);
      }
    } catch (e) {
      console.error('Error managing folders when Files view opened:', e);
    }
  }, [activeView]);

  // Listen for new group creation and create folder immediately
  useEffect(() => {
    const handleGroupCreated = (event) => {
      try {
        const newGroup = event.detail?.group;
        if (!newGroup || !newGroup.name) return;
        
        // Define department names that should not have folders
        const departmentNames = ['hr', 'it', 'finance', 'marketing'];
        
        // Don't create folders for departments
        if (departmentNames.includes(newGroup.name.toLowerCase())) return;
        
        // Check if folder already exists
        const foldersNow = JSON.parse(localStorage.getItem('filesFolders') || '[]') || [];
        if (!foldersNow.find(f => f.name === newGroup.name)) {
          const newFolder = {
            id: foldersNow.length ? Math.max(...foldersNow.map(x => x.id)) + 1 : 1,
            name: newGroup.name,
            createdAt: new Date().toISOString()
          };
          foldersNow.push(newFolder);
          localStorage.setItem('filesFolders', JSON.stringify(foldersNow));
          window.dispatchEvent(new CustomEvent('foldersUpdated'));
          setFolders(foldersNow);
        }
      } catch (e) {
        console.error('Error creating folder for new group:', e);
      }
    };
    
    const handleStorageChange = (e) => {
      if (e.key === 'groups') {
        setRefreshTrigger(prev => prev + 1);
      }
    };

    window.addEventListener('groupCreated', handleGroupCreated);
    window.addEventListener('storage', handleStorageChange);
    return () => {
      window.removeEventListener('groupCreated', handleGroupCreated);
      window.removeEventListener('storage', handleStorageChange);
    };
  }, []);

  // Periodic refresh for groups to keep dropdown in sync
  useEffect(() => {
    const interval = setInterval(() => {
      setRefreshTrigger(prev => prev + 1);
    }, 10000);

    return () => {
      clearInterval(interval);
    };
  }, []);

  // Handlers for opening a folder and showing folder detail view
  const handleOpenFolder = (folder) => {
    // find the folder in the nested folder tree so we get the latest object reference
    try {
  const raw = JSON.parse(localStorage.getItem('filesFolders') || '[]') || [];
  const foldersNow = buildNestedFolders(raw);
  const found = findFolderById(foldersNow, folder.id);
      if (found) {
        setSelectedFolder(found);
        setFolders(foldersNow);
      } else {
        setSelectedFolder(folder);
      }
    } catch (e) {
      setSelectedFolder(folder);
    }
    // ensure subfolders/files arrays exist
    try {
      const raw = JSON.parse(localStorage.getItem('filesFolders') || '[]') || [];
      const foldersNow = buildNestedFolders(raw);
        const f = findFolderById(foldersNow, folder.id);
        if (f && !('subfolders' in f)) {
          f.subfolders = [];
          f.files = [];
          localStorage.setItem('filesFolders', JSON.stringify(foldersNow));
          window.dispatchEvent(new CustomEvent('foldersUpdated'));
        }
    } catch (e) {}
  };

  const handleBackToFolders = () => {
    if (!selectedFolder) return;
    // go up one level if parent exists
    try {
      const foldersNow = JSON.parse(localStorage.getItem('filesFolders') || '[]') || [];
      if (selectedFolder.parentId) {
        const parent = findFolderById(foldersNow, selectedFolder.parentId);
        setSelectedFolder(parent || null);
      } else {
        setSelectedFolder(null);
      }
    } catch (e) {
      setSelectedFolder(null);
    }
  };

  const handleAddSubfolder = () => {
    const name = prompt('Enter folder name');
    if (!name) return;
    try {
  const raw = JSON.parse(localStorage.getItem('filesFolders') || '[]') || [];
  const foldersNow = buildNestedFolders(raw);
  // find parent in nested structure
  const parent = findFolderById(foldersNow, selectedFolder.id);
      if (!parent) {
        console.warn('AddSubfolder: parent not found in stored folders, selectedFolder:', selectedFolder, 'foldersNow:', foldersNow);
      }
      const allIds = collectAllFolderIds(foldersNow);
      const newId = allIds.length ? Math.max(...allIds) + 1 : 1;
      const sub = { id: newId, name, createdAt: new Date().toISOString(), parentId: selectedFolder.id, subfolders: [], files: [] };
      if (!parent) return; // abort if parent not found
      if (!parent.subfolders) parent.subfolders = [];
      parent.subfolders.push(sub);
  localStorage.setItem('filesFolders', JSON.stringify(foldersNow));
      window.dispatchEvent(new CustomEvent('foldersUpdated'));
      setFolders(foldersNow);
      // refresh selectedFolder reference from updated tree
      const refreshed = findFolderById(foldersNow, parent.id);
      setSelectedFolder(refreshed);
    } catch (e) { console.error(e); }
  };

  // Build breadcrumb path array from root to a folder
  const getFolderPath = (folder) => {
    if (!folder) return [];
    const foldersNow = folders || [];
    const path = [];
    const recurse = (node, targetId, stack = []) => {
      if (!node) return null;
      if (node.id === targetId) return [...stack, node];
      const subs = node.subfolders || [];
      for (let i = 0; i < subs.length; i++) {
        const res = recurse(subs[i], targetId, [...stack, node]);
        if (res) return res;
      }
      return null;
    };
    // try each root folder
    for (let i = 0; i < foldersNow.length; i++) {
      const root = foldersNow[i];
      const res = recurse(root, folder.id, []);
      if (res) {
        return res;
      }
    }
    return [{ id: folder.id, name: folder.name }];
  };

  // Recursively find a folder by id in nested folders
  const findFolderById = (nodes, id) => {
    if (!nodes) return null;
    for (let i = 0; i < nodes.length; i++) {
      const n = nodes[i];
      if (n.id === id) return n;
      const subs = n.subfolders || [];
      // if subfolders are stored as ids (legacy) convert
      if (subs.length && typeof subs[0] === 'number') {
        // find by id in top-level
        const top = nodes.find(x => x.id === id);
        if (top) return top;
      } else {
        const found = findFolderById(subs, id);
        if (found) return found;
      }
    }
    return null;
  };

  const collectAllFolderIds = (nodes) => {
    const ids = [];
    const walk = (n) => {
      ids.push(n.id);
      const subs = n.subfolders || [];
      subs.forEach(s => walk(s));
    };
    nodes.forEach(root => walk(root));
    return ids;
  };

  // Remove a folder by id from a nested tree; returns updated tree and removed ids
  const removeFolderById = (nodes, id) => {
    const removed = new Set();
    // deep copy to avoid mutating caller unexpectedly
    const copy = JSON.parse(JSON.stringify(nodes || []));
    const collectIds = (n) => {
      removed.add(n.id);
      (n.subfolders || []).forEach(collectIds);
    };
    const walk = (arr) => {
      for (let i = arr.length - 1; i >= 0; i--) {
        const n = arr[i];
        if (n.id === id) {
          collectIds(n);
          arr.splice(i, 1);
        } else if (n.subfolders && n.subfolders.length) {
          walk(n.subfolders);
        }
      }
    };
    walk(copy);
    return { updated: copy, removedIds: Array.from(removed) };
  };

  const handleDeleteFolder = (folderId) => {
    if (!window.confirm('Delete this folder and all its subfolders/files? This cannot be undone.')) return;
    try {
      const raw = JSON.parse(localStorage.getItem('filesFolders') || '[]') || [];
      const nested = buildNestedFolders(raw);
      const { updated, removedIds } = removeFolderById(nested, folderId);
      if (!removedIds.length) return;
      // remove files whose folderId in removedIds
      const files = JSON.parse(localStorage.getItem('files') || '[]') || [];
      const remainingFiles = files.filter(f => !removedIds.includes(f.folderId));
      localStorage.setItem('files', JSON.stringify(remainingFiles));
      // persist updated folders
      localStorage.setItem('filesFolders', JSON.stringify(updated));
      window.dispatchEvent(new CustomEvent('foldersUpdated'));
      setFolders(updated);
      // if selectedFolder was deleted, clear selection
      if (selectedFolder && removedIds.includes(selectedFolder.id)) setSelectedFolder(null);
    } catch (e) { console.error(e); }
  };

  const handleDeleteFile = (fileId) => {
    if (!window.confirm('Delete this file? This cannot be undone.')) return;
    try {
      const files = JSON.parse(localStorage.getItem('files') || '[]') || [];
      const remaining = files.filter(f => f.id !== fileId);
      localStorage.setItem('files', JSON.stringify(remaining));
      // remove file references from folders
      const raw = JSON.parse(localStorage.getItem('filesFolders') || '[]') || [];
      const nested = buildNestedFolders(raw);
      const walk = (arr) => {
        arr.forEach(n => {
          if (n.files && Array.isArray(n.files)) {
            n.files = n.files.filter(fid => fid !== fileId);
          }
          if (n.subfolders && n.subfolders.length) walk(n.subfolders);
        });
      };
      walk(nested);
      localStorage.setItem('filesFolders', JSON.stringify(nested));
      window.dispatchEvent(new CustomEvent('foldersUpdated'));
      setFolders(nested);
      if (selectedFolder) {
        const refreshed = findFolderById(nested, selectedFolder.id);
        setSelectedFolder(refreshed);
      }
    } catch (e) { console.error(e); }
  };

  const handleFileSelect = async (e) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    try {
      const storedFiles = JSON.parse(localStorage.getItem('files') || '[]') || [];
      const raw = JSON.parse(localStorage.getItem('filesFolders') || '[]') || [];
      const foldersNow = buildNestedFolders(raw);
      const allIds = storedFiles.map((x) => x.id || 0);
      const base = allIds.length ? Math.max(...allIds) : 0;

      const readFileAsDataUrl = (file) =>
        new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onerror = () => reject(new Error('File read error'));
          reader.onload = () => resolve(reader.result);
          reader.readAsDataURL(file);
        });

      const metas = await Promise.all(
        files.map(async (file, idx) => {
          const dataUrl = await readFileAsDataUrl(file).catch((_) => null);
          const id = base + idx + 1;
          return {
            id,
            name: file.name,
            title: (file.name || '').replace(/\.[^.]+$/, ''),
            size: file.size,
            type: file.type || (file.name.split('.').pop() || '').toUpperCase(),
            uploadedAt: new Date().toISOString(),
            folderId: selectedFolder.id,
            fileUrl: dataUrl, // data URL or null
          };
        })
      );

      // append to storedFiles and persist
      storedFiles.push(...metas);
      localStorage.setItem('files', JSON.stringify(storedFiles));

      // update selected folder's files array in the nested tree
      const parent = findFolderById(foldersNow, selectedFolder.id);
      if (!parent.files) parent.files = [];
      const newFileIds = metas.map((f) => f.id);
      parent.files.push(...newFileIds);
      localStorage.setItem('filesFolders', JSON.stringify(foldersNow));
      window.dispatchEvent(new CustomEvent('foldersUpdated'));
      setFolders(foldersNow);

      // refresh selected folder reference
      const refreshed = findFolderById(foldersNow, parent.id);
      setSelectedFolder(refreshed);

      // Dispatch a cross-window event so Ops can show a notification about the new files
      try {
        const mainFolderName = (() => {
          // Build path by walking up parents to root and join names
          const parts = [];
          let cur = parent;
          while (cur) {
            parts.unshift(cur.name || `folder-${cur.id}`);
            if (!cur.parentId) break;
            cur = findFolderById(foldersNow, cur.parentId);
          }
          return parts.join("/");
        })();

        const payload = {
          type: 'fileAdded',
          files: metas.map((f) => ({ id: f.id, name: f.name, size: f.size, type: f.type, uploadedAt: f.uploadedAt })),
          folderId: parent.id,
          folderPath: mainFolderName,
        };
        // Persist Ops notifications so OpsDashboard can load them later (or in other tabs)
        try {
          const existing = JSON.parse(localStorage.getItem('opsNotifications') || '[]') || [];
          const entry = {
            id: `file-${Date.now()}-${Math.random().toString(36).slice(2,8)}`,
            files: payload.files,
            folderId: payload.folderId,
            folderPath: payload.folderPath,
            receivedAt: new Date().toISOString(),
            read: false,
          };
          existing.unshift(entry);
          // keep the list bounded to a reasonable size
          localStorage.setItem('opsNotifications', JSON.stringify(existing.slice(0, 200)));
        } catch (e) {
          // ignore storage errors
        }
        // dispatch event for in-window listeners
        window.dispatchEvent(new CustomEvent('fileAdded', { detail: payload }));
      } catch (e) {
        console.error('fileAdded dispatch failed', e);
      }

      // clear input
      if (fileInputRef.current) fileInputRef.current.value = null;
    } catch (e) {
      console.error(e);
    }
  };

  const handleGroupsChange = (updated) => {
    setGroups(updated);
  };

  const filteredData = emp.filter(
    (i) =>
      i.name.toLowerCase().includes(query.toLowerCase()) &&
      (selectedGroup === "" || i.group === selectedGroup)
  );

  // Load real notifications from localStorage
  useEffect(() => {
    const loadNotifications = () => {
      const storedNotifications = JSON.parse(
        localStorage.getItem("adminNotifications") || "[]"
      );
      // Filter out any dummy/sample notifications and only keep real user notifications
      const realNotifications = storedNotifications.filter(
        (n) => n.type === "newUser" && n.userEmail && n.userEmail.includes("@")
      );
      setNotifications(realNotifications);

      // Update localStorage with cleaned notifications
      if (realNotifications.length !== storedNotifications.length) {
        localStorage.setItem(
          "adminNotifications",
          JSON.stringify(realNotifications)
        );
      }
    };

    // Initial load
    loadNotifications();

    // Check for new notifications every 10 seconds
    const interval = setInterval(loadNotifications, 10000);

    return () => clearInterval(interval);
  }, []);

  const handleNotificationClick = (notification) => {
    // Get user details from employee details storage
    const employeeDetails = JSON.parse(
      localStorage.getItem(`employeeDetails_${notification.userEmail}`) || "{}"
    );

    const user = {
      name:
        `${employeeDetails.firstName || ""} ${
          employeeDetails.lastName || ""
        }`.trim() || notification.userEmail,
      email: notification.userEmail,
      department: employeeDetails.department || "Not specified",
    };

    setPendingUser(user);
    setShowNotifications(false);
    setShowApprovalModal(true);

    // Mark notification as read
    const updatedNotifications = notifications.map((n) =>
      n.id === notification.id ? { ...n, read: true } : n
    );
    setNotifications(updatedNotifications);
    localStorage.setItem(
      "adminNotifications",
      JSON.stringify(updatedNotifications)
    );
  };

  const handleApproveUser = () => {
    if (!pendingUser || !selectedGroup) return;

    // Get current accounts
    const accounts = JSON.parse(localStorage.getItem("userAccounts") || "{}");

    // Update the user's data with admin-assigned group
    if (accounts[pendingUser.email]) {
      accounts[pendingUser.email].adminAssignedGroup = selectedGroup;
      accounts[pendingUser.email].approvedByAdmin = true;
      accounts[pendingUser.email].approvalDate = new Date().toISOString();
    }

    // Save updated accounts
    localStorage.setItem("userAccounts", JSON.stringify(accounts));

    // Also persist approval into employeeDetails_{email} so other dashboards which read employeeDetails pick it up
    try {
      const detailsKey = `employeeDetails_${pendingUser.email}`;
      const details =
        JSON.parse(localStorage.getItem(detailsKey) || "{}") || {};
      details.adminAssignedGroup = selectedGroup;
      details.approvedByAdmin = true;
      details.approvalDate = new Date().toISOString();
      localStorage.setItem(detailsKey, JSON.stringify(details));
    } catch (e) {}

    // Remove the notification
    const updatedNotifications = notifications.filter(
      (n) => !(n.type === "newUser" && n.userEmail === pendingUser.email)
    );
    setNotifications(updatedNotifications);
    localStorage.setItem(
      "adminNotifications",
      JSON.stringify(updatedNotifications)
    );

    // Update groups' user counts and persist
    try {
      const storedGroups =
        JSON.parse(localStorage.getItem("groups") || "[]") || [];
      const gIndex = storedGroups.findIndex((g) => g.name === selectedGroup);
      if (gIndex !== -1) {
        storedGroups[gIndex].users = (storedGroups[gIndex].users || 0) + 1;
      } else {
        storedGroups.push({
          id: storedGroups.length
            ? Math.max(...storedGroups.map((x) => x.id)) + 1
            : 1,
          name: selectedGroup,
          users: 1,
        });
      }
      localStorage.setItem("groups", JSON.stringify(storedGroups));
      setGroups(storedGroups);
    } catch (e) {}

    // Add user to emp list shown in AdminDashboard immediately
    try {
      const employeeDetails =
        JSON.parse(
          localStorage.getItem(`employeeDetails_${pendingUser.email}`) || "{}"
        ) || {};
      const fullName =
        `${employeeDetails.firstName || ""} ${
          employeeDetails.lastName || ""
        }`.trim() || pendingUser.email;
      const newRow = {
        id:
          employeeDetails.employeeId ||
          (emp.length ? Math.max(...emp.map((x) => x.id)) + 1 : 1),
        name: fullName,
        group: selectedGroup,
        email: pendingUser.email,
      };
      setEmp((prev) => {
        // avoid duplicates
        if (prev.find((p) => p.email === pendingUser.email)) return prev;
        return [...prev, newRow];
      });
    } catch (e) {}

    // Dispatch a custom event so other components (OpsDashboard, AddGroups) can react immediately
    try {
      const evt = new CustomEvent("userApproved", {
        detail: { email: pendingUser.email, group: selectedGroup },
      });
      window.dispatchEvent(evt);
    } catch (e) {}

    // Close modals and refresh data
    setShowApprovalModal(false);
    setPendingUser(null);
    setSelectedGroup("");

    // Refresh the displayed data
    setRefreshTrigger((prev) => prev + 1);

    console.log(
      `User ${pendingUser.email} approved and assigned to ${selectedGroup}`
    );
  };

  const unreadCount = notifications.filter((n) => !n.read).length;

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
          <div style={{ position: "relative" }} ref={notificationRef}>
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
              style={{ cursor: "pointer" }}
              onClick={() => setShowNotifications(!showNotifications)}
            >
              <path d="M10.268 21a2 2 0 0 0 3.464 0" />
              <path d="M3.262 15.326A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.673C19.41 13.956 18 12.499 18 8A6 6 0 0 0 6 8c0 4.499-1.411 5.956-2.738 7.326" />
            </svg>
            {unreadCount > 0 && (
              <span
                style={{
                  position: "absolute",
                  top: "-5px",
                  right: "-5px",
                  background: "#ff4444",
                  color: "white",
                  borderRadius: "50%",
                  width: "20px",
                  height: "20px",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: "12px",
                  fontWeight: "bold",
                }}
              >
                {unreadCount}
              </span>
            )}
            {showNotifications && (
              <div
                style={{
                  position: "absolute",
                  top: "100%",
                  right: "0",
                  background: "white",
                  border: "1px solid #ddd",
                  borderRadius: "8px",
                  boxShadow: "0 4px 12px rgba(0,0,0,0.15)",
                  minWidth: "300px",
                  maxHeight: "400px",
                  overflowY: "auto",
                  zIndex: 1000,
                  marginTop: "5px",
                }}
              >
                <div
                  style={{
                    padding: "12px 16px",
                    borderBottom: "1px solid #eee",
                    fontWeight: "bold",
                  }}
                >
                  Notifications ({notifications.length})
                </div>
                {notifications.length === 0 ? (
                  <div
                    style={{
                      padding: "20px",
                      textAlign: "center",
                      color: "#666",
                    }}
                  >
                    No notifications
                  </div>
                ) : (
                  notifications.map((notification) => (
                    <div
                      key={notification.id}
                      style={{
                        padding: "12px 16px",
                        borderBottom: "1px solid #f0f0f0",
                        cursor: "pointer",
                        backgroundColor: notification.read ? "#f9f9f9" : "#fff",
                      }}
                      onClick={() => handleNotificationClick(notification)}
                    >
                      <div
                        style={{
                          fontWeight: notification.read ? "normal" : "bold",
                        }}
                      >
                        {notification.message}
                      </div>
                      <div
                        style={{
                          fontSize: "12px",
                          color: "#666",
                          marginTop: "4px",
                        }}
                      >
                        {new Date(notification.timestamp).toLocaleString()}
                      </div>
                    </div>
                  ))
                )}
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
                    navigate("/adminProfile");
                  }}
                >
                  Profile
                </div>
                <div
                  className="profile-item"
                  onClick={() => {
                    localStorage.removeItem("loginEmail");
                    localStorage.removeItem("isAdmin");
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
            className={`sidebar-item ${activeView === "users" ? "active" : ""}`}
            title="Dashboard"
            onClick={() => setActiveView("users")}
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
          <div
            className={`sidebar-item ${
              activeView === "groups" ? "active" : ""
            }`}
            title="Add Groups"
            onClick={() => setActiveView("groups")}
            aria-label="Add Groups"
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
              className="lucide lucide-users-round-icon lucide-users-round"
            >
              <path d="M18 21a8 8 0 0 0-16 0" />
              <circle cx="10" cy="8" r="5" />
              <path d="M22 20c0-3.37-2-6.5-4-8a5 5 0 0 0-.45-8.3" />
            </svg>
            {sidebarExpanded && (
              <span className="sidebar-label">Add Groups</span>
            )}
          </div>
          <div
            className={`sidebar-item ${activeView === "files" ? "active" : ""}`}
            title="Add Files"
            onClick={() => setActiveView("files")}
            aria-label="Add Files"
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
              className="lucide lucide-files-icon lucide-files"
            >
              <path d="M15 2a2 2 0 0 1 1.414.586l4 4A2 2 0 0 1 21 8v7a2 2 0 0 1-2 2h-8a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2z" />
              <path d="M15 2v4a2 2 0 0 0 2 2h4" />
              <path d="M5 7a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h8a2 2 0 0 0 1.732-1" />
            </svg>
            {sidebarExpanded && (
              <span className="sidebar-label">Add Files</span>
            )}
          </div>
        </div>

        <div className="content-area">
          {activeView === "users" && (
            <>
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

                  <Button
                    variant="outline-secondary"
                    onClick={() => {
                      setEmp(emp.filter((i) => !selectedRows.includes(i.id)));
                      setSelectedRows([]);
                    }}
                  >
                    <TrashIcon width={16} height={16} />
                  </Button>
                </div>
              </div>

              <Table bordered hover className="employee-table">
                <thead>
                  <tr>
                    <th>
                      <input
                        type="checkbox"
                        checked={isSelectAll}
                        onChange={handleSelectAll}
                      />
                    </th>
                    <th>Employee ID</th>
                    <th>Name</th>
                    <th>Group</th>
                    <th>Profile</th>
                    <th>Remove User</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredData.map((i) => (
                    <tr key={i.id}>
                      <td>
                        <input
                          type="checkbox"
                          checked={selectedRows.includes(i.id)}
                          onChange={() => handleSelectrow(i.id)}
                        />
                      </td>
                      <td>{i.id}</td>
                      <td>{i.name}</td>
                      <td>{i.group}</td>
                      <td>
                        <svg
                          xmlns="http://www.w3.org/2000/svg"
                          width="24"
                          height="24"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth={2}
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          className="lucide lucide-id-card-icon lucide-id-card"
                          onClick={() => setPreviewUser(i)}
                          title="View Profile"
                          style={{ color: 'black', cursor: 'pointer' }}
                        >
                          <path d="M16 10h2" />
                          <path d="M16 14h2" />
                          <path d="M6.17 15a3 3 0 0 1 5.66 0" />
                          <circle cx="9" cy="11" r="2" />
                          <rect x="2" y="5" width="20" height="14" rx="2" />
                        </svg>
                      </td>
                      <td>
                        <svg
                          xmlns="http://www.w3.org/2000/svg"
                          width="24"
                          height="24"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth={2}
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          className="lucide lucide-user-round-minus-icon lucide-user-round-minus"
                          onClick={() => removeUser(i.id)}
                          style={{ color: 'red', cursor: 'pointer' }}
                          title="Remove User"
                        >
                          <path d="M2 21a8 8 0 0 1 13.292-6" />
                          <circle cx="10" cy="8" r="5" />
                          <path d="M22 19h-6" />
                        </svg>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            </>
          )}
          {activeView === "groups" && (
            <AddGroups
              embedded
              groupsData={groups}
              onGroupsChange={handleGroupsChange}
            />
          )}
          {activeView === "files" && (
            <div className="files-view">
              <div className="workspace-header">
                <h2>File Management</h2>
              </div>
              <div style={{ padding: "20px" }}>
                {!selectedFolder ? (
                  <>
                    <p style={{ color: '#555' }}>Folders (created per group):</p>
                    <div style={{ marginTop: '10px' }}>
                      {folders && folders.length ? (
                        <div className="folder-grid">
                          {folders.filter(f => {
                            // Only show root folders (no parentId)
                            if (f.parentId) return false;
                            
                            // Define department names that should not be displayed
                            const departmentNames = ['hr', 'it', 'finance', 'marketing'];
                            if (departmentNames.includes((f.name || '').toLowerCase())) return false;
                            
                            return true;
                          }).map(f => (
                            <div key={f.id} className="folder-tile">
                              <div onClick={() => handleOpenFolder(f)} style={{ cursor: 'pointer' }}>
                                <div style={{ display: 'flex', justifyContent: 'center' }}>
                                  <FolderClosedIcon width={72} height={72} />
                                </div>
                                <div style={{ marginTop: 10, fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }} title={f.name}>
                                  {f.name}
                                </div>
                                <div style={{ marginTop: 6 }}>
                                  <small style={{ color: '#777' }}>{new Date(f.createdAt).toLocaleDateString()}</small>
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <div style={{ color: '#777' }}>No folders yet. Add groups to create folders.</div>
                      )}
                    </div>
                  </>
                ) : (
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 12 }}>
                      <button onClick={handleBackToFolders} style={{ padding: '6px 10px', borderRadius: 6, border: '1px solid #ccc', background: '#fff', cursor: 'pointer' }}>Back</button>
                      <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                        {(() => {
                          const path = getFolderPath(selectedFolder);
                          return path.map((seg, idx) => (
                            <span key={seg.id} onClick={() => { if (idx === path.length - 1) return; const target = findFolderById(folders, seg.id); setSelectedFolder(target); }} style={{ cursor: idx === path.length - 1 ? 'default' : 'pointer', color: idx === path.length - 1 ? '#000' : '#1976d2', fontWeight: 600 }}>{seg.name}{' \\ '}</span>
                          ));
                        })()}
                      </div>
                      <div style={{ marginLeft: 'auto', display: 'flex', gap: 8 }}>
                        <button onClick={handleAddSubfolder} style={{ padding: '6px 10px', borderRadius: 6, border: '1px solid #1976d2', background: '#1976d2', color: '#fff', cursor: 'pointer' }}>Add Folder</button>
                        <label style={{ display: 'inline-block', padding: '6px 10px', borderRadius: 6, border: '1px solid #1976d2', background: '#fff', color: '#1976d2', cursor: 'pointer' }}>
                          Add Files
                          <input ref={fileInputRef} type="file" multiple style={{ display: 'none' }} onChange={handleFileSelect} />
                        </label>
                      </div>
                    </div>

                    <div style={{ marginTop: 12 }}>
                      <h4 style={{ marginBottom: 8 }}>Subfolders</h4>
                      <div className="subfolders-container">
                        <div className="subfolders-grid">
                          {(() => {
                            // Get current selected folder object from nested folders
                            const parent = findFolderById(folders, selectedFolder.id) || selectedFolder || {};
                            const subsRaw = parent.subfolders || [];
                            const subs = subsRaw.map(s => (typeof s === 'number' ? findFolderById(folders, s) : s)).filter(Boolean);
                            if (!subs.length) return <div style={{ color: '#777' }}>No subfolders</div>;
                            return subs.map(s => (
                              <div key={s.id} style={{ width: 120, textAlign: 'center', padding: 8, border: '1px solid #eee', borderRadius: 8, position: 'relative' }}>
                                <div style={{ position: 'absolute', top: 6, right: 6 }}>
                                  <button onClick={(e) => { e.stopPropagation(); handleDeleteFolder(s.id); }} title="Delete subfolder" style={{ border: 'none', background: 'transparent', cursor: 'pointer', color: '#d9534f' }}><TrashIcon width={16} height={16} /></button>
                                </div>
                                <div onClick={() => handleOpenFolder(s)} style={{ cursor: 'pointer' }}>
                                  <FolderClosedIcon width={48} height={48} />
                                  <div style={{ marginTop: 6, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{s.name}</div>
                                </div>
                              </div>
                            ));
                          })()}
                        </div>
                      </div>
                    </div>

                    <div style={{ marginTop: 18 }}>
                      <h4 style={{ marginBottom: 8 }}>Files</h4>
                      <div className="files-container">
                        {(() => {
                          const allFiles = JSON.parse(localStorage.getItem('files') || '[]') || [];
                          const filesIn = allFiles.filter(f => f.folderId === selectedFolder.id);
                          if (!filesIn.length) return <div style={{ color: '#777' }}>No files</div>;
                          return (
                            <ul className="files-list">
                              {filesIn.map(file => (
                                <li key={file.id} style={{ padding: 8, borderBottom: '1px solid #f3f3f3' }}>
                                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                        <div>
                                          <strong>{file.name}</strong>
                                          <div style={{ fontSize: 12, color: '#666' }}>{(file.size/1024).toFixed(1)} KB • {new Date(file.uploadedAt).toLocaleString()}</div>
                                        </div>
                                        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                                          <button style={{ border: 'none', background: 'transparent', color: '#1976d2', cursor: 'pointer' }}>Download</button>
                                          <button onClick={() => handleDeleteFile(file.id)} style={{ border: 'none', background: 'transparent', color: '#d9534f', cursor: 'pointer' }} title="Delete file"><TrashIcon width={16} height={16} /></button>
                                        </div>
                                      </div>
                                </li>
                              ))}
                            </ul>
                          );
                        })()}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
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
      {showApprovalModal && pendingUser && (
        <div
          style={{
            position: "fixed",
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            background: "rgba(0, 0, 0, 0.5)",
            display: "flex",
            justifyContent: "center",
            alignItems: "center",
            zIndex: 2000,
          }}
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setShowApprovalModal(false);
              setPendingUser(null);
              setSelectedGroup("");
            }
          }}
        >
          <div
            style={{
              background: "#fff",
              borderRadius: "12px",
              padding: "2rem",
              maxWidth: "500px",
              width: "90%",
              boxShadow: "0 8px 32px rgba(0, 0, 0, 0.15)",
            }}
          >
            <h3 style={{ marginBottom: "1.5rem", color: "#333" }}>
              Approve New User
            </h3>
            <div style={{ marginBottom: "1.5rem" }}>
              <div style={{ marginBottom: "0.5rem" }}>
                <strong>Name:</strong> {pendingUser.name}
              </div>
              <div style={{ marginBottom: "0.5rem" }}>
                <strong>Email:</strong> {pendingUser.email}
              </div>
              <div style={{ marginBottom: "1rem" }}>
                <strong>Department:</strong> {pendingUser.department}
              </div>
              <div style={{ marginBottom: "0.5rem" }}>
                <strong>Assign to Group:</strong>
              </div>
              <select
                style={{
                  width: "100%",
                  padding: "8px 12px",
                  border: "1px solid #ddd",
                  borderRadius: "6px",
                  fontSize: "14px",
                }}
                onChange={(e) => setSelectedGroup(e.target.value)}
                value={selectedGroup}
              >
                <option value="">Select a group...</option>
                {groups.map((group) => (
                  <option key={group.id || group.name} value={group.name}>
                    {group.name}
                  </option>
                ))}
              </select>
            </div>
            <div
              style={{
                display: "flex",
                gap: "1rem",
                justifyContent: "flex-end",
              }}
            >
              <button
                onClick={() => {
                  setShowApprovalModal(false);
                  setPendingUser(null);
                  setSelectedGroup("");
                }}
                style={{
                  background: "#6c757d",
                  color: "#fff",
                  border: "none",
                  borderRadius: "8px",
                  padding: "10px 20px",
                  cursor: "pointer",
                  fontWeight: 600,
                }}
              >
                Cancel
              </button>
              <button
                onClick={() => handleApproveUser()}
                disabled={!selectedGroup}
                style={{
                  background: selectedGroup ? "#28a745" : "#ccc",
                  color: "#fff",
                  border: "none",
                  borderRadius: "8px",
                  padding: "10px 20px",
                  cursor: selectedGroup ? "pointer" : "not-allowed",
                  fontWeight: 600,
                }}
              >
                Approve
              </button>
            </div>
            <p style={{ fontSize: "0.7rem", marginTop: "1rem", color: "#666" }}>
              (Click outside to close)
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

export default AdminDashboard;
