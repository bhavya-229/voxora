import React, { useState, useEffect } from "react";
import { 
  Utensils, Users, LayoutGrid, Plus, ChefHat, 
  Map, UserPlus, CheckCircle2, Eye, ShieldAlert,
  AlertTriangle, Hammer, ToggleLeft, ToggleRight,
  UserCheck, DollarSign, MessageSquare
} from "lucide-react";
import API from "../utils/apiClient";
import Sidebar from "../components/Sidebar";
import { showAlert, showSuccess, showError } from "../utils/alertHelper";

export default function RestaurantHub() {
  const [activeTab, setActiveTab] = useState("tables");
  const [floors, setFloors] = useState({});
  const [categories, setCategories] = useState([]);
  const [staff, setStaff] = useState([]);
  const [isLoading, setIsLoading] = useState(true);

  // Forms states
  const [newStaff, setNewStaff] = useState({ username: "", email: "", displayName: "", role: "waiter" });
  const [newMenuItem, setNewMenuItem] = useState({ item_name: "", price: "", category_name: "Main Course", description: "" });
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    setIsLoading(true);
    try {
      const [tablesRes, menuRes, staffRes] = await Promise.all([
        API.get("/restaurant/tables"),
        API.get("/restaurant/menu"),
        API.get("/livechat-staff")
      ]);

      setFloors(tablesRes.data || {});
      setCategories(menuRes.data || []);
      setStaff(staffRes.data || []);
    } catch (err) {
      console.error("Failed to load restaurant dashboard data:", err);
      showError("Could not retrieve restaurant operations details.");
    } finally {
      setIsLoading(false);
    }
  };

  // Handle staff creation
  const handleCreateStaff = async (e) => {
    e.preventDefault();
    if (!newStaff.username || !newStaff.email) {
      showAlert("Username and Email are required.");
      return;
    }
    setIsSubmitting(true);
    try {
      await API.post("/restaurant/staff", newStaff);
      showSuccess(`Successfully added staff member ${newStaff.displayName || newStaff.username}.`);
      setNewStaff({ username: "", email: "", displayName: "", role: "waiter" });
      // Refresh staff list
      const staffRes = await API.get("/livechat-staff");
      setStaff(staffRes.data || []);
    } catch (err) {
      console.error(err);
      showError(err.response?.data?.error || "Failed to create staff member.");
    } finally {
      setIsSubmitting(false);
    }
  };

  // Handle staff role update
  const handleUpdateRole = async (staffName, newRole) => {
    try {
      const res = await API.put("/restaurant/staff/role", {
        staff_name: staffName,
        role_name: newRole
      });
      showSuccess(res.data?.message || "Role updated.");
      // Refresh staff list
      const staffRes = await API.get("/livechat-staff");
      setStaff(staffRes.data || []);
    } catch (err) {
      console.error(err);
      showError("Failed to update role.");
    }
  };

  // Handle menu item creation
  const handleCreateMenuItem = async (e) => {
    e.preventDefault();
    if (!newMenuItem.item_name || !newMenuItem.price) {
      showAlert("Item name and price are required.");
      return;
    }
    setIsSubmitting(true);
    try {
      await API.post("/restaurant/menu", newMenuItem);
      showSuccess(`Created menu item '${newMenuItem.item_name}'.`);
      setNewMenuItem({ item_name: "", price: "", category_name: "Main Course", description: "" });
      // Refresh menu categories
      const menuRes = await API.get("/restaurant/menu");
      setCategories(menuRes.data || []);
    } catch (err) {
      console.error(err);
      showError("Failed to add menu item.");
    } finally {
      setIsSubmitting(false);
    }
  };

  // Handle availability toggle
  const handleToggleAvailability = async (itemName, currentStatus) => {
    try {
      await API.patch("/restaurant/menu/stock", {
        item_name: itemName,
        is_available: !currentStatus
      });
      // Update local state instantly
      setCategories(prev => prev.map(cat => ({
        ...cat,
        items: cat.items.map(item => 
          item.name === itemName ? { ...item, isAvailable: !currentStatus } : item
        )
      })));
      showSuccess(`Updated status for ${itemName}.`);
    } catch (err) {
      console.error(err);
      showError("Failed to update availability.");
    }
  };

  // Color mappings for table statuses
  const getTableStatusStyle = (status) => {
    switch (status) {
      case "AVAILABLE":
        return {
          bg: "bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-900/50",
          text: "text-emerald-700 dark:text-emerald-400",
          icon: <CheckCircle2 className="w-5 h-5 text-emerald-500" />,
          badge: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
        };
      case "OCCUPIED":
        return {
          bg: "bg-rose-50 dark:bg-rose-950/30 border-rose-200 dark:border-rose-900/50",
          text: "text-rose-700 dark:text-rose-400",
          icon: <ChefHat className="w-5 h-5 text-rose-500" />,
          badge: "bg-rose-500/10 text-rose-600 dark:text-rose-400"
        };
      case "RESERVED":
        return {
          bg: "bg-violet-50 dark:bg-violet-950/30 border-violet-200 dark:border-violet-900/50",
          text: "text-violet-700 dark:text-violet-400",
          icon: <Eye className="w-5 h-5 text-violet-500" />,
          badge: "bg-violet-500/10 text-violet-600 dark:text-violet-400"
        };
      case "MAINTENANCE":
        return {
          bg: "bg-amber-50 dark:bg-amber-950/30 border-amber-200 dark:border-amber-900/50",
          text: "text-amber-700 dark:text-amber-400",
          icon: <Hammer className="w-5 h-5 text-amber-500" />,
          badge: "bg-amber-500/10 text-amber-600 dark:text-amber-400"
        };
      default:
        return {
          bg: "bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800",
          text: "text-slate-700 dark:text-slate-400",
          icon: <ShieldAlert className="w-5 h-5 text-slate-500" />,
          badge: "bg-slate-500/10 text-slate-600"
        };
    }
  };

  return (
    <div className="flex h-screen bg-[#f8fafc] dark:bg-slate-955 overflow-hidden text-slate-800 dark:text-slate-100 font-sans">
      <Sidebar activeMenu="restaurant_hub" />

      <main className="flex-1 overflow-y-auto p-8 lg:px-12">
        {/* Header Section */}
        <div className="mb-8 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-extrabold tracking-tight bg-gradient-to-r from-[#714B67] to-[#aa85a1] bg-clip-text text-transparent">
              Restaurant Manager Hub
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
              Real-time floor layout checks, staff role allocation, and dynamic menu management.
            </p>
          </div>
          <button 
            onClick={fetchData}
            className="self-start md:self-auto px-4 py-2 text-sm font-semibold rounded-xl bg-white dark:bg-slate-800 border border-[#e2e8f0] dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 transition shadow-sm"
          >
            Refresh System
          </button>
        </div>

        {/* Custom Tab Switcher */}
        <div className="flex border-b border-[#e2e8f0] dark:border-slate-800 gap-6 mb-8">
          <button 
            onClick={() => setActiveTab("tables")}
            className={`pb-3 text-sm font-bold flex items-center gap-2 border-b-2 transition-all ${
              activeTab === "tables" 
                ? "border-[#714B67] text-[#714B67] dark:text-white" 
                : "border-transparent text-slate-400 dark:text-slate-500 hover:text-slate-600"
            }`}
          >
            <Map className="w-4 h-4" />
            Floor layout & Tables
          </button>
          <button 
            onClick={() => setActiveTab("staff")}
            className={`pb-3 text-sm font-bold flex items-center gap-2 border-b-2 transition-all ${
              activeTab === "staff" 
                ? "border-[#714B67] text-[#714B67] dark:text-white" 
                : "border-transparent text-slate-400 dark:text-slate-500 hover:text-slate-600"
            }`}
          >
            <Users className="w-4 h-4" />
            Staff & Roles
          </button>
          <button 
            onClick={() => setActiveTab("menu")}
            className={`pb-3 text-sm font-bold flex items-center gap-2 border-b-2 transition-all ${
              activeTab === "menu" 
                ? "border-[#714B67] text-[#714B67] dark:text-white" 
                : "border-transparent text-slate-400 dark:text-slate-500 hover:text-slate-600"
            }`}
          >
            <Utensils className="w-4 h-4" />
            Menu Catalog
          </button>
        </div>

        {/* Loading state */}
        {isLoading ? (
          <div className="flex flex-col items-center justify-center py-20 gap-3">
            <div className="animate-spin w-8 h-8 border-4 border-slate-200 border-t-[#714B67] rounded-full"></div>
            <p className="text-slate-400 text-sm font-medium">Synchronizing restaurant registers...</p>
          </div>
        ) : (
          <div className="space-y-12">
            
            {/* TAB 1: FLOORS & TABLES */}
            {activeTab === "tables" && (
              <div className="space-y-10">
                {Object.keys(floors).length === 0 ? (
                  <div className="bg-white dark:bg-slate-900 border border-[#e2e8f0] dark:border-slate-800 rounded-3xl p-10 text-center">
                    <p className="text-slate-400 text-sm">No floors or tables seeded. Run seed command to setup layouts.</p>
                  </div>
                ) : (
                  Object.entries(floors).map(([floorName, tables]) => (
                    <div key={floorName} className="space-y-4">
                      <div className="flex items-center gap-2 border-l-4 border-[#714B67] pl-3">
                        <h2 className="text-lg font-bold text-slate-700 dark:text-slate-300">{floorName}</h2>
                        <span className="text-xs bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded text-slate-500">
                          {tables.length} {tables.length === 1 ? "Table" : "Tables"}
                        </span>
                      </div>
                      
                      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
                        {tables.map(table => {
                          const style = getTableStatusStyle(table.status);
                          return (
                            <div 
                              key={table.number} 
                              className={`border rounded-2xl p-4 flex flex-col justify-between h-32 transition hover:shadow-md ${style.bg}`}
                            >
                              <div className="flex items-start justify-between">
                                <span className="font-extrabold text-sm tracking-tight">{table.number}</span>
                                {style.icon}
                              </div>
                              
                              <div className="mt-4 flex items-center justify-between">
                                <span className="text-xs text-slate-500 font-medium">
                                  {table.capacity} Seats
                                </span>
                                <span className={`text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded ${style.badge}`}>
                                  {table.status}
                                </span>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}

            {/* TAB 2: STAFF & ROLES */}
            {activeTab === "staff" && (
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                {/* Staff list */}
                <div className="lg:col-span-2 space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-lg font-extrabold text-slate-700 dark:text-slate-300">Staff List</h3>
                    <span className="text-xs bg-slate-100 dark:bg-slate-800 text-slate-500 px-2 py-0.5 rounded font-medium">
                      {staff.length} Active Staff
                    </span>
                  </div>

                  <div className="bg-white dark:bg-slate-900 border border-[#e2e8f0] dark:border-slate-800 rounded-3xl overflow-hidden shadow-sm">
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse">
                        <thead>
                          <tr className="bg-slate-50 dark:bg-slate-800/50 border-b border-[#e2e8f0] dark:border-slate-800">
                            <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-slate-500">Staff Member</th>
                            <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-slate-500">Username / Email</th>
                            <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-slate-500">Current Role</th>
                            <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-slate-500">Change Role</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#e2e8f0] dark:divide-slate-800">
                          {staff.map((s) => (
                            <tr key={s.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/30 transition-colors">
                              <td className="px-6 py-4 font-bold">{s.displayName || s.username}</td>
                              <td className="px-6 py-4 text-xs text-slate-500">
                                <div>@{s.username}</div>
                                <div>{s.email}</div>
                              </td>
                              <td className="px-6 py-4">
                                <span className="text-xs font-extrabold bg-[#714B67]/10 text-[#714B67] px-2.5 py-1 rounded-full uppercase tracking-wider">
                                  {s.role || "staff"}
                                </span>
                              </td>
                              <td className="px-6 py-4">
                                <select 
                                  value={s.role || "staff"}
                                  onChange={(e) => handleUpdateRole(s.displayName || s.username, e.target.value)}
                                  className="text-xs border rounded bg-white dark:bg-slate-800 dark:border-slate-700 px-2 py-1 outline-none"
                                >
                                  <option value="waiter">Waiter</option>
                                  <option value="chef">Chef</option>
                                  <option value="host">Host</option>
                                  <option value="admin">Admin</option>
                                  <option value="staff">Staff</option>
                                </select>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>

                {/* Staff creation form */}
                <div className="space-y-4">
                  <h3 className="text-lg font-extrabold text-slate-700 dark:text-slate-300">Create Staff Member</h3>
                  
                  <form onSubmit={handleCreateStaff} className="bg-white dark:bg-slate-900 border border-[#e2e8f0] dark:border-slate-800 rounded-3xl p-6 shadow-sm space-y-4">
                    <div>
                      <label className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-1 block">Display Name</label>
                      <input 
                        type="text" 
                        placeholder="John Doe" 
                        value={newStaff.displayName}
                        onChange={(e) => setNewStaff(prev => ({ ...prev, displayName: e.target.value }))}
                        className="w-full border rounded-xl px-4 py-2 text-sm bg-slate-50 dark:bg-slate-800 dark:border-slate-700 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-1 block">Username *</label>
                      <input 
                        type="text" 
                        placeholder="johndoe" 
                        value={newStaff.username}
                        onChange={(e) => setNewStaff(prev => ({ ...prev, username: e.target.value }))}
                        className="w-full border rounded-xl px-4 py-2 text-sm bg-slate-50 dark:bg-slate-800 dark:border-slate-700 focus:outline-none"
                        required
                      />
                    </div>
                    <div>
                      <label className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-1 block">Email *</label>
                      <input 
                        type="email" 
                        placeholder="john@restaurant.com" 
                        value={newStaff.email}
                        onChange={(e) => setNewStaff(prev => ({ ...prev, email: e.target.value }))}
                        className="w-full border rounded-xl px-4 py-2 text-sm bg-slate-50 dark:bg-slate-800 dark:border-slate-700 focus:outline-none"
                        required
                      />
                    </div>
                    <div>
                      <label className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-1 block">Default Role</label>
                      <select 
                        value={newStaff.role}
                        onChange={(e) => setNewStaff(prev => ({ ...prev, role: e.target.value }))}
                        className="w-full border rounded-xl px-4 py-2 text-sm bg-slate-50 dark:bg-slate-800 dark:border-slate-700 focus:outline-none"
                      >
                        <option value="waiter">Waiter</option>
                        <option value="chef">Chef</option>
                        <option value="host">Host</option>
                        <option value="admin">Admin</option>
                      </select>
                    </div>

                    <button 
                      type="submit" 
                      disabled={isSubmitting}
                      className="w-full bg-[#714B67] hover:bg-[#5b3c53] text-white text-sm font-bold py-2.5 rounded-xl transition flex items-center justify-center gap-2 shadow-md shadow-[#714B67]/20"
                    >
                      <UserPlus className="w-4 h-4" />
                      {isSubmitting ? "Creating..." : "Add Staff Member"}
                    </button>
                  </form>
                </div>
              </div>
            )}

            {/* TAB 3: MENU ITEMS */}
            {activeTab === "menu" && (
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                {/* Menu display list */}
                <div className="lg:col-span-2 space-y-8">
                  {categories.map((cat) => (
                    <div key={cat.id} className="space-y-3">
                      <h4 className="text-md font-extrabold text-slate-700 dark:text-slate-300 border-b border-slate-200 dark:border-slate-800 pb-2">
                        {cat.name}
                      </h4>
                      
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {cat.items.map((item) => (
                          <div 
                            key={item.id}
                            className={`bg-white dark:bg-slate-900 border border-[#e2e8f0] dark:border-slate-800 rounded-2xl p-5 flex justify-between shadow-sm transition hover:shadow-md ${
                              !item.isAvailable ? "opacity-60" : ""
                            }`}
                          >
                            <div className="flex-1 space-y-1">
                              <div className="flex items-center gap-2">
                                <h5 className="font-bold text-sm">{item.name}</h5>
                                {!item.isAvailable && (
                                  <span className="text-[9px] font-black tracking-wider uppercase bg-rose-500/10 text-rose-500 px-1.5 py-0.5 rounded">
                                    Sold Out
                                  </span>
                                )}
                              </div>
                              <p className="text-xs text-slate-400 line-clamp-2">{item.description}</p>
                              <div className="text-xs text-[#714B67] dark:text-[#aa85a1] font-extrabold pt-1">
                                ${parseFloat(item.price).toFixed(2)}
                              </div>
                            </div>

                            <button 
                              onClick={() => handleToggleAvailability(item.name, item.isAvailable)}
                              className="ml-4 flex items-center justify-center p-1 rounded-lg text-slate-400 hover:text-[#714B67]"
                              title={item.isAvailable ? "Mark out of stock" : "Mark in stock"}
                            >
                              {item.isAvailable ? (
                                <ToggleRight className="w-9 h-9 text-[#714B67]" />
                              ) : (
                                <ToggleLeft className="w-9 h-9 text-slate-300 dark:text-slate-600" />
                              )}
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>

                {/* Menu creation form */}
                <div className="space-y-4">
                  <h3 className="text-lg font-extrabold text-slate-700 dark:text-slate-300">Add Menu Item</h3>
                  
                  <form onSubmit={handleCreateMenuItem} className="bg-white dark:bg-slate-900 border border-[#e2e8f0] dark:border-slate-800 rounded-3xl p-6 shadow-sm space-y-4">
                    <div>
                      <label className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-1 block">Item Name *</label>
                      <input 
                        type="text" 
                        placeholder="Grilled Chicken Sandwich" 
                        value={newMenuItem.item_name}
                        onChange={(e) => setNewMenuItem(prev => ({ ...prev, item_name: e.target.value }))}
                        className="w-full border rounded-xl px-4 py-2 text-sm bg-slate-50 dark:bg-slate-800 dark:border-slate-700 focus:outline-none"
                        required
                      />
                    </div>
                    <div>
                      <label className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-1 block">Price ($) *</label>
                      <input 
                        type="number" 
                        step="0.01" 
                        placeholder="12.99" 
                        value={newMenuItem.price}
                        onChange={(e) => setNewMenuItem(prev => ({ ...prev, price: e.target.value }))}
                        className="w-full border rounded-xl px-4 py-2 text-sm bg-slate-50 dark:bg-slate-800 dark:border-slate-700 focus:outline-none"
                        required
                      />
                    </div>
                    <div>
                      <label className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-1 block">Category *</label>
                      <input 
                        type="text" 
                        placeholder="Starters, Main Course, Drinks" 
                        value={newMenuItem.category_name}
                        onChange={(e) => setNewMenuItem(prev => ({ ...prev, category_name: e.target.value }))}
                        className="w-full border rounded-xl px-4 py-2 text-sm bg-slate-50 dark:bg-slate-800 dark:border-slate-700 focus:outline-none"
                        required
                      />
                    </div>
                    <div>
                      <label className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-1 block">Description</label>
                      <textarea 
                        placeholder="Served with french fries and garlic sauce..." 
                        value={newMenuItem.description}
                        onChange={(e) => setNewMenuItem(prev => ({ ...prev, description: e.target.value }))}
                        className="w-full border rounded-xl px-4 py-2 text-sm bg-slate-50 dark:bg-slate-800 dark:border-slate-700 focus:outline-none resize-none h-20"
                      />
                    </div>

                    <button 
                      type="submit" 
                      disabled={isSubmitting}
                      className="w-full bg-[#714B67] hover:bg-[#5b3c53] text-white text-sm font-bold py-2.5 rounded-xl transition flex items-center justify-center gap-2 shadow-md shadow-[#714B67]/20"
                    >
                      <Plus className="w-4 h-4" />
                      {isSubmitting ? "Adding..." : "Add to Menu"}
                    </button>
                  </form>
                </div>
              </div>
            )}
            
          </div>
        )}
      </main>
    </div>
  );
}
