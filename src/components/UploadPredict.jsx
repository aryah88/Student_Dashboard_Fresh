// src/components/UploadPredict.jsx
"use client";

import { useState } from "react";
import axios from "axios";

export default function UploadPredict() {
  const [file, setFile] = useState(null);
  const [status, setStatus] = useState("");
  const [downloadUrl, setDownloadUrl] = useState(null);

  async function onSubmit(e) {
    e.preventDefault();
    if (!file) {
      setStatus("Select a CSV first.");
      return;
    }

    setStatus("Uploading...");
    setDownloadUrl(null);

    try {
      const form = new FormData();
      form.append("file", file);

      const resp = await axios.post("http://localhost:8000/predict", form, {
        headers: { "Content-Type": "multipart/form-data" },
      });

      // if the backend returns JSON prediction array, we save it into public/predict_result.json manually
      // but for now show success and let user open Analytics.
      setStatus("Predictions received.");
      // if the backend returns a file URL or JSON, you can handle it here.
      // e.g. setDownloadUrl(resp.data.url) or create blob and a downloadable link.
      if (resp.data) {
        // create a downloadable blob (CSV) if needed
        try {
          const json = JSON.stringify(resp.data, null, 2);
          const blob = new Blob([json], { type: "application/json" });
          const url = URL.createObjectURL(blob);
          setDownloadUrl(url);
        } catch (err) {
          // ignore
        }
      }
    } catch (err) {
      console.error(err);
      setStatus(
        err?.response?.data?.message || "Upload failed — check backend and try again."
      );
    }
  }

  return (
    <form className="upload-area" onSubmit={onSubmit}>
      <div className="card" style={{padding:16}}>
        <h3 style={{margin:0}}>Upload CSV to predict</h3>
        <p className="muted" style={{marginTop:8}}>Choose a CSV (student_id,name,class,comprehension,attention,focus,retention,engagement_time)</p>

        <div className="file-row">
          <input
            className="input-file"
            type="file"
            accept=".csv"
            onChange={(e) => {
              setFile(e.target.files?.[0] || null);
              setStatus("");
            }}
          />
          <button className="btn btn-primary" type="submit">Upload &amp; Predict</button>
        </div>

        <div style={{marginTop:12}}>
          <span className="kv">Selected:</span> {file ? file.name : <span className="muted">No file chosen</span>}
        </div>

        <div style={{marginTop:10, minHeight:20}}>
          <div className="muted">{status}</div>
          {downloadUrl && (
            <div style={{marginTop:8}}>
              <a className="nav-link" href={downloadUrl} download="predictions.json">Download predictions</a>
            </div>
          )}
        </div>
      </div>
    </form>
  );
}
