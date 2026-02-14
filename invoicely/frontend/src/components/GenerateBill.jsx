import React, { useState, useEffect } from "react";
import axios from "axios";
import jsPDF from "jspdf";
import html2canvas from "html2canvas";

const API_URL = "http://localhost:5000/api";

function GenerateBill() {
  const [items, setItems] = useState([]);
  const [search, setSearch] = useState("");
  const [quantity, setQuantity] = useState("");
  const [billItems, setBillItems] = useState([]);
  const [toast, setToast] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [isListening, setIsListening] = useState(false);
  const [customerName, setCustomerName] = useState("");
  const [specialPrice, setSpecialPrice] = useState("");

  // Initialize speech recognition
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  const recognition = new SpeechRecognition();
  recognition.continuous = false;
  recognition.interimResults = false;
  recognition.lang = 'hi-IN';

  recognition.onresult = (event)=> {
    const transcript = event.results[0][0].transcript;
    setSearch(transcript);
    setIsListening(false);
  };
  recognition.onerror = (event) => {
    console.error('Speech recognition error:', event.error);
    setIsListening(false);
    showToast("❌ Voice recognition failed. Please try again.");
  };
  recognition.onend = () => {
    setIsListening(false);
  };

  const startListening = () => {
    try {
      setIsListening(true);
      recognition.start();
    } catch (err) {
      console.error('Speech recognition error:', err);
      setIsListening(false);
      showToast("❌ Voice recognition not supported in your browser.");
    }
  };

  console.log(billItems);

  useEffect(() => {
    const fetchItems = async () => {
      try {
        setLoading(true);
        const response = await axios.get(`${API_URL}/items`);
        setItems(response.data);
        setError("");
      } catch (err) {
        setError("Failed to load items. Please try again.");
        console.error("Error fetching items:", err);
      } finally {
        setLoading(false);
      }
    };
    fetchItems();
  }, []);

  const handleAddToBill = (item) => {
    if (quantity === "" || quantity <= 0) {
      alert("Please enter a valid quantity.");
      return;
    }
    const itemPrice = specialPrice ? parseFloat(specialPrice) : item.price;
    const itemTotal = itemPrice * parseFloat(quantity);
    const billItem = {
      ...item,
      price: itemPrice,
      quantity: parseFloat(quantity),
      total: itemTotal,
      isSpecialPrice: !!specialPrice
    };
    setBillItems([...billItems, billItem]);
    setSearch("");
    setQuantity("");
    setSpecialPrice("");
    showToast("✅ Item added to bill!");
  };

  const handleCreateInvoice = async () => {
    if (!customerName.trim()) {
      showToast("❌ Please enter customer name");
      return;
    }

    try {
      const res = await fetch(`${API_URL}/invoices`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ 
          customerName: customerName.trim(),
          items: billItems 
        }),
      });

      if (!res.ok) {
        const errorData = await res.json();
        console.error("Error creating invoice:", errorData);
        alert("Failed to create invoice.");
        return;
      }

      const data = await res.json();
      console.log("Invoice created successfully:", data);
      showToast("✅ Invoice created successfully!");
      setBillItems([]);
      setCustomerName("");
    } catch (err) {
      console.error("Network error:", err);
      alert("Something went wrong.");
    }
  };

  const showToast = (message) => {
    setToast(message);
    setTimeout(() => {
      setToast("");
    }, 3000);
  };

  const totalAmount = billItems.reduce((sum, item) => sum + item.total, 0);

  const handleDownloadPDF = () => {
    // Create a temporary div for PDF generation
    const tempDiv = document.createElement('div');
    tempDiv.innerHTML = `
      <div style="width: 210mm; min-height: 297mm; padding: 10mm; font-family: Arial, sans-serif; background: white;">
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 8mm;">
          <div style="display: flex; align-items: center; gap: 10mm;">
            <h1 style="font-size: 28px; font-weight: bold; color: #1F2937;">🧾 Invoice</h1>
            <p style="color: #6B7280; font-size: 14px;">Customer: ${customerName}</p>
          </div>
          <div style="text-align: right;">
            <p style="color: #6B7280; font-size: 14px;">Date: ${new Date().toLocaleDateString()}</p>
          </div>
        </div>

        <div style="margin-bottom: 8mm;">
          <table style="width: 100%; border-collapse: collapse; margin-bottom: 5mm;">
            <thead>
              <tr style="background-color: #3B82F6; color: white;">
                <th style="padding: 4mm 3mm; text-align: left; font-weight: 600; width: 8%;">S.No</th>
                <th style="padding: 4mm 3mm; text-align: left; font-weight: 600; width: 30%;">Item Name</th>
                <th style="padding: 4mm 3mm; text-align: left; font-weight: 600; width: 15%;">MRP</th>
                <th style="padding: 4mm 3mm; text-align: left; font-weight: 600; width: 15%;">Quantity</th>
                <th style="padding: 4mm 3mm; text-align: left; font-weight: 600; width: 15%;">Price/Unit</th>
                <th style="padding: 4mm 3mm; text-align: left; font-weight: 600; width: 17%;">Total</th>
              </tr>
            </thead>
            <tbody>
              ${billItems.map((item, index) => `
                <tr style="border-bottom: 1px solid #E5E7EB;">
                  <td style="padding: 3mm 3mm; color: #4B5563; font-size: 12px;">${index + 1}</td>
                  <td style="padding: 3mm 3mm; color: #1F2937; font-weight: 500; font-size: 12px;">${item.name}</td>
                  <td style="padding: 3mm 3mm; color: #4B5563; font-size: 12px;">${item.mrp ? `₹${item.mrp}` : '-'}</td>
                  <td style="padding: 3mm 3mm; color: #4B5563; font-size: 12px;">${item.quantity} ${item.unit}</td>
                  <td style="padding: 3mm 3mm; color: #4B5563; font-size: 12px;">₹${item.price}</td>
                  <td style="padding: 3mm 3mm; color: #4B5563; font-size: 12px;">₹${item.total.toFixed(2)}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>

        <div style="border-top: 2px solid #E5E7EB; padding-top: 5mm; margin-top: 5mm;">
          <div style="display: flex; justify-content: flex-end; align-items: center;">
            <div style="text-align: right;">
              <p style="color: #6B7280; font-size: 14px; margin-bottom: 1mm;">Total Amount:</p>
              <h2 style="font-size: 24px; font-weight: bold; color: #047857;">
                ₹${totalAmount.toFixed(2)}
              </h2>
            </div>
          </div>
        </div>

        <div style="margin-top: 5mm; text-align: center; color: #6B7280; font-size: 12px;">
          <p>Thank you for your business!</p>
        </div>
      </div>
    `;
    document.body.appendChild(tempDiv);

    html2canvas(tempDiv, {
      scale: 2,
      useCORS: true,
      logging: false,
      windowWidth: 210 * 3.78, // Convert mm to pixels (1mm = 3.78px)
      windowHeight: 297 * 3.78
    }).then((canvas) => {
      const imgData = canvas.toDataURL("image/png");
      const pdf = new jsPDF("p", "mm", "a4");
      const pdfWidth = pdf.internal.pageSize.getWidth();
      const pdfHeight = pdf.internal.pageSize.getHeight();
      pdf.addImage(imgData, "PNG", 0, 0, pdfWidth, pdfHeight);
      pdf.save("invoice.pdf");
      document.body.removeChild(tempDiv);
    });
  };

  const handlePrint = () => {
    // Create a temporary div for printing
    const tempDiv = document.createElement('div');
    tempDiv.innerHTML = `
      <div style="width: 210mm; min-height: 297mm; padding: 10mm; font-family: Arial, sans-serif; background: white;">
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 8mm;">
          <div style="display: flex; align-items: center; gap: 10mm;">
            <h1 style="font-size: 28px; font-weight: bold; color: #1F2937;">🧾 Invoice</h1>
            <p style="color: #6B7280; font-size: 14px;">Customer: ${customerName}</p>
          </div>
          <div style="text-align: right;">
            <p style="color: #6B7280; font-size: 14px;">Date: ${new Date().toLocaleDateString()}</p>
          </div>
        </div>

        <div style="margin-bottom: 8mm;">
          <table style="width: 100%; border-collapse: collapse; margin-bottom: 5mm;">
            <thead>
              <tr style="background-color: #3B82F6; color: white;">
                <th style="padding: 4mm 3mm; text-align: left; font-weight: 600; width: 8%;">S.No</th>
                <th style="padding: 4mm 3mm; text-align: left; font-weight: 600; width: 30%;">Item Name</th>
                <th style="padding: 4mm 3mm; text-align: left; font-weight: 600; width: 15%;">MRP</th>
                <th style="padding: 4mm 3mm; text-align: left; font-weight: 600; width: 15%;">Quantity</th>
                <th style="padding: 4mm 3mm; text-align: left; font-weight: 600; width: 15%;">Price/Unit</th>
                <th style="padding: 4mm 3mm; text-align: left; font-weight: 600; width: 17%;">Total</th>
              </tr>
            </thead>
            <tbody>
              ${billItems.map((item, index) => `
                <tr style="border-bottom: 1px solid #E5E7EB;">
                  <td style="padding: 3mm 3mm; color: #4B5563; font-size: 12px;">${index + 1}</td>
                  <td style="padding: 3mm 3mm; color: #1F2937; font-weight: 500; font-size: 12px;">${item.name}</td>
                  <td style="padding: 3mm 3mm; color: #4B5563; font-size: 12px;">${item.mrp ? `₹${item.mrp}` : '-'}</td>
                  <td style="padding: 3mm 3mm; color: #4B5563; font-size: 12px;">${item.quantity} ${item.unit}</td>
                  <td style="padding: 3mm 3mm; color: #4B5563; font-size: 12px;">₹${item.price}</td>
                  <td style="padding: 3mm 3mm; color: #4B5563; font-size: 12px;">₹${item.total.toFixed(2)}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>

        <div style="border-top: 2px solid #E5E7EB; padding-top: 5mm; margin-top: 5mm;">
          <div style="display: flex; justify-content: flex-end; align-items: center;">
            <div style="text-align: right;">
              <p style="color: #6B7280; font-size: 14px; margin-bottom: 1mm;">Total Amount:</p>
              <h2 style="font-size: 24px; font-weight: bold; color: #047857;">
                ₹${totalAmount.toFixed(2)}
              </h2>
            </div>
          </div>
        </div>

        <div style="margin-top: 5mm; text-align: center; color: #6B7280; font-size: 12px;">
          <p>Thank you for your business!</p>
        </div>
      </div>
    `;

    // Create a new window for printing
    const printWindow = window.open('', '_blank');
    printWindow.document.write(`
      <html>
        <head>
          <title>Invoice</title>
          <style>
            @media print {
              body { 
                margin: 0;
                padding: 0;
              }
              @page {
                size: A4;
                margin: 0;
              }
              table {
                width: 100%;
                border-collapse: collapse;
              }
              th, td {
                padding: 8mm 5mm;
              }
            }
          </style>
        </head>
        <body>
          ${tempDiv.innerHTML}
        </body>
      </html>
    `);
    printWindow.document.close();
    
    // Wait for content to load then print
    setTimeout(() => {
      printWindow.focus();
      printWindow.print();
      printWindow.close();
    }, 500);
  };

  const handleRemoveItem = (index) => {
    setBillItems(billItems.filter((_, i) => i !== index));
    showToast("✅ Item removed from bill!");
  };

  const handleNewInvoice = () => {
    setBillItems([]);
    setCustomerName("");
    setSearch("");
    setQuantity("");
    setSpecialPrice("");
    showToast("✅ New invoice started!");
  };

  return (
    <div className="flex flex-col items-center min-h-screen bg-gray-100 p-6">
      <div className="flex justify-between items-center w-full max-w-4xl mb-8">
        <h2 className="text-3xl font-bold text-gray-800">
          🧾 Generate Bill
        </h2>
        <button
          onClick={handleNewInvoice}
          className="bg-purple-500 hover:bg-purple-600 text-white px-6 py-3 rounded-lg shadow transition duration-300"
        >
          📄 New Invoice
        </button>
      </div>

      {error && (
        <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded relative mb-4">
          {error}
        </div>
      )}

      {toast && (
        <div className="fixed top-4 right-4 bg-green-500 text-white px-6 py-3 rounded-lg shadow-lg z-50 transition duration-300">
          {toast}
        </div>
      )}

      <div className="flex flex-col md:flex-row items-center gap-4 mb-8 w-full max-w-3xl">
        <input
          type="text"
          placeholder="Customer Name"
          value={customerName}
          onChange={(e) => setCustomerName(e.target.value)}
          className="border border-gray-300 rounded-lg p-3 w-full md:w-1/4 focus:outline-none focus:ring-2 focus:ring-blue-400"
          disabled={loading}
        />
        <div className="relative w-full md:w-1/3">
          <input
            type="text"
            placeholder="Search Item"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="border border-gray-300 rounded-lg p-3 w-full focus:outline-none focus:ring-2 focus:ring-blue-400 pr-12"
            disabled={loading}
          />
          <button
            onClick={startListening}
            className={`absolute right-3 top-1/2 transform -translate-y-1/2 p-2 rounded-full ${
              isListening 
                ? 'bg-red-500 hover:bg-red-600 animate-pulse' 
                : 'bg-blue-500 hover:bg-blue-600'
            } text-white transition-colors duration-300`}
            disabled={loading}
            title="Voice Search"
          >
            🎤
          </button>
        </div>
        <input
          type="number"
          placeholder="Quantity"
          value={quantity}
          onChange={(e) => setQuantity(e.target.value)}
          className="border border-gray-300 rounded-lg p-3 w-full md:w-1/6 focus:outline-none focus:ring-2 focus:ring-blue-400"
          disabled={loading}
        />
        <input
          type="number"
          placeholder="Special Price (Optional)"
          value={specialPrice}
          onChange={(e) => setSpecialPrice(e.target.value)}
          className="border border-gray-300 rounded-lg p-3 w-full md:w-1/4 focus:outline-none focus:ring-2 focus:ring-blue-400"
          disabled={loading}
        />
      </div>

      <div className="w-full max-w-4xl mb-10">
        {loading ? (
          <p className="text-gray-500 text-center">Loading items...</p>
        ) : search.trim() !== "" ? (
          items.filter((item) =>
            item.name.toLowerCase().includes(search.toLowerCase())
          ).length > 0 ? (
            items
              .filter((item) =>
                item.name.toLowerCase().includes(search.toLowerCase())
              )
              .map((item, index) => (
                <div
                  key={index}
                  className="flex flex-col md:flex-row justify-between items-center bg-white rounded-lg p-4 shadow mb-4"
                >
                  <div className="flex flex-col md:flex-row items-center gap-2">
                    <span className="text-lg font-semibold">{item.name}</span>
                    <span className="text-gray-600 text-sm">
                      ₹{item.price} / {item.unit}
                    </span>
                    {item.mrp && (
                      <span className="text-gray-500 text-sm">
                        (MRP: ₹{item.mrp})
                      </span>
                    )}
                  </div>
                  <button
                    onClick={() => handleAddToBill(item)}
                    className="bg-green-500 hover:bg-green-600 text-white py-2 px-4 rounded-lg font-semibold mt-2 md:mt-0 disabled:opacity-50"
                    disabled={loading}
                  >
                    ➕ Add
                  </button>
                </div>
              ))
          ) : (
            <p className="text-center text-red-500 font-medium">
              ❌ No items found.
            </p>
          )
        ) : (
          <p className="text-gray-500 text-center">
            🔍 Start typing to search items...
          </p>
        )}
      </div>

      {/* Cart Section */}
      {billItems.length > 0 && (
        <div className="w-full max-w-4xl mb-10">
          <h3 className="text-2xl font-semibold text-gray-700 mb-4">🛒 Cart</h3>
          <div className="bg-white rounded-lg shadow-lg overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-[#3B82F6]">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-medium text-white uppercase tracking-wider">Item</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-white uppercase tracking-wider">MRP</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-white uppercase tracking-wider">Quantity</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-white uppercase tracking-wider">Price</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-white uppercase tracking-wider">Total</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-white uppercase tracking-wider">Action</th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {billItems.map((item, index) => (
                    <tr key={index} className="hover:bg-gray-50">
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="text-sm font-medium text-gray-900">{item.name}</div>
                        <div className="text-sm text-gray-500">{item.unit}</div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                        {item.mrp ? `₹${item.mrp}` : '-'}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                        {item.quantity}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                        ₹{item.price}
                        {item.isSpecialPrice && (
                          <span className="ml-2 text-xs text-purple-600">(Special)</span>
                        )}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                        ₹{item.total.toFixed(2)}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                        <button
                          onClick={() => handleRemoveItem(index)}
                          className="text-red-600 hover:text-red-900 bg-red-100 hover:bg-red-200 px-3 py-1 rounded-full transition-colors duration-200"
                        >
                          Remove
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot className="bg-gray-50">
                  <tr>
                    <td colSpan="4" className="px-6 py-4 text-right text-sm font-medium text-gray-900">
                      Total Amount:
                    </td>
                    <td className="px-6 py-4 text-sm font-medium text-gray-900">
                      ₹{totalAmount.toFixed(2)}
                    </td>
                    <td></td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Action Buttons */}
      <div className="mt-6 flex gap-4">
        <button
          onClick={handleCreateInvoice}
          className="bg-blue-500 hover:bg-blue-600 text-white px-6 py-3 rounded-lg shadow transition duration-300 disabled:opacity-50"
          disabled={loading || billItems.length === 0}
        >
          {loading ? "Creating..." : "💾 Save Invoice"}
        </button>
        <button
          onClick={handleDownloadPDF}
          className="bg-red-500 hover:bg-red-600 text-white px-6 py-3 rounded-lg shadow transition duration-300 disabled:opacity-50"
          disabled={loading || billItems.length === 0}
        >
          📥 Download PDF
        </button>
        <button
          onClick={handlePrint}
          className="bg-yellow-500 hover:bg-yellow-600 text-white px-6 py-3 rounded-lg shadow transition duration-300 disabled:opacity-50"
          disabled={loading || billItems.length === 0}
        >
          🖨 Print Invoice
        </button>
      </div>
    </div>
  );
}

export default GenerateBill;
