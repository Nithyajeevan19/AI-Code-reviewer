import { useState, createContext, useEffect } from "react";
import formatExactTime from "../utility/timeResponse";
import { API_URL } from "../config/api";

export const InputContext = createContext();

const INITIAL_REVIEW_DATA = {
  summary: [],
  issues: [],
  suggestions: [],
  fixes: [],
  best_practices: [],
  complexity_analysis: [],
  security_concerns: [],
  optimization_opportunities: [],
  code_style: [],
};

export default function InputContextProvider({ children }) {
  const [language, setLanguage] = useState("javascript");
  const [code, setCode] = useState("");
  const [data, setData] = useState(INITIAL_REVIEW_DATA);

  const [loading, setIsLoading] = useState(false);
  const [responseTime, setResponseTime] = useState("");
  const [history, setHistory] = useState([]);
  const [format, setFormat] = useState('brief');
  const [tone, setTone] = useState('concise');
  const [isAuthenticated, setIsAuthenticated] = useState(false);

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (token) {
      setIsAuthenticated(true);
      fetchHistoryFromBackend();
    }
  }, []);

  const clearAuthSession = () => {
    localStorage.removeItem('token');
    setIsAuthenticated(false);
    setHistory([]);
  };

  const handleLoginSuccess = async (token) => {
    localStorage.setItem('token', token);
    setIsAuthenticated(true);
    await fetchHistoryFromBackend();
  };

  // Fetch history from backend
  const fetchHistoryFromBackend = async () => {
    try {
      const token = localStorage.getItem('token');
      if (!token) {
        setHistory([]);
        return;
      }

      const response = await fetch(`${API_URL}/api/history/all`, {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });

      if (response.ok) {
        const result = await response.json();
        setHistory(result.history || []);
        setIsAuthenticated(true);
      } else if (response.status === 401 || response.status === 403) {
        clearAuthSession();
      } else {
        console.error('Failed to fetch history:', response.status);
      }
    } catch (error) {
      console.error('Error fetching history:', error);
    }
  };

  const saveHistoryToBackend = async (historyData) => {
    try {
      const token = localStorage.getItem('token');
      if (!token) return;

      const response = await fetch(`${API_URL}/api/history/save`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(historyData)
      });

      if (response.ok) {
        const result = await response.json();
        if (result.history) {
          setHistory(prev => [result.history, ...prev]);
        }
      } else if (response.status === 401 || response.status === 403) {
        clearAuthSession();
      } else {
        console.error('Failed to save history:', response.status);
      }
    } catch (error) {
      console.error('Error saving history:', error);
    }
  };

  const handleSubmit = async () => {
    setResponseTime("");
    const startTime = Date.now();
    if (!code.trim()) return;
    setIsLoading(true);

    const token = localStorage.getItem('token');

    if (!token) {
      setData({
        ...INITIAL_REVIEW_DATA,
        title: "Authentication Error",
        summary: ["Please log in first to analyze code"],
      });
      setIsLoading(false);
      return;
    }

    try {
      const res = await fetch(`${API_URL}/api/analysis/analyze`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${token}`
        },
        body: JSON.stringify({
          code,
          language,
          format,
          tone
        })
      });

      if (!res.ok) {
        if (res.status === 401 || res.status === 403) {
          clearAuthSession();
        }
        const errorData = await res.json().catch(() => ({}));
        throw new Error(errorData.message || "Failed to analyze code");
      }

      const result = await res.json();
      const timeTaken = Date.now() - startTime;
      setResponseTime(formatExactTime(timeTaken));

      const parsedData = result.data;
      if (!parsedData) {
        throw new Error("No data received from server");
      }

      setData(parsedData);

      await saveHistoryToBackend({
        title: (parsedData.title || `${language} Code Review`).slice(0, 100),
        code,
        language,
        format,
        tone,
        analysisResult: parsedData,
      });

    } catch (e) {
      console.error("Analysis error:", e);
      setData({
        ...INITIAL_REVIEW_DATA,
        title: "Analysis Error",
        summary: [e.message || "Failed to parse AI response or API returned invalid data."],
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleLogout = () => {
    clearAuthSession();
    setCode("");
    setResponseTime("");
    setData(INITIAL_REVIEW_DATA);
  };

  return (
    <InputContext.Provider
      value={{
        code,
        language,
        setCode,
        setLanguage,
        data,
        setData,
        handleSubmit,
        loading,
        responseTime,
        setResponseTime,
        history,
        setHistory,
        format,
        tone,
        setFormat,
        setTone,
        fetchHistoryFromBackend,
        isAuthenticated,
        setIsAuthenticated,
        handleLoginSuccess,
        handleLogout
      }}
    >
      {children}
    </InputContext.Provider>
  );
}


