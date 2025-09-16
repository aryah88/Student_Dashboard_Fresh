// src/app/page.js
import Nav from "../components/Nav";
import dynamic from "next/dynamic";
const UploadPredict = dynamic(() => import("../components/UploadPredict"), { ssr: false });

export default function HomePage() {
  return (
    <>
      <Nav />
      <main className="container" style={{paddingTop:18}}>
        <section className="hero card">
          <div style={{display:'flex', justifyContent:'space-between', gap:16, alignItems:'center', flexWrap:'wrap'}}>
            <div style={{flex:1, minWidth:280}}>
              <h1>CognitionLab — student performance, simplified.</h1>
              

              
            </div>

            <div style={{width:220}}>
              <div className="card" style={{textAlign:'center'}}>
                <div style={{fontSize:22, fontWeight:700}}>Quick stats</div>
                <div className="muted" style={{marginTop:8}}>Avg predicted</div>
                <div style={{fontSize:20, marginTop:6}}>—</div>
                <div className="muted" style={{fontSize:13, marginTop:8}}>Use Analytics after a prediction run</div>
              </div>
            </div>
          </div>
        </section>

        <section id="upload" style={{marginTop:18}}>
          <h2 style={{marginBottom:8}}>Upload CSV &amp; Predict</h2>
          <p className="muted" style={{marginTop:0}}>Upload a CSV of student cognitive metrics and the server will return predicted assessment scores (and persona clusters).</p>

          <div style={{marginTop:12}}>
            <UploadPredict />
          </div>
           <div style={{marginTop:12}}>
                <a className="nav-link" href="/charts" style={{marginRight:8}}>View Analytics →</a>
                
            </div>

          <div style={{marginTop:18}} className="card">
            <div style={{fontWeight:700, marginBottom:6}}>How it works</div>
            <ol className="muted" style={{marginLeft:18}}>
              <li>Upload a CSV</li>
              <li>Backend returns predictions</li>
              <li>Open Analytics to explore charts & persona clusters</li>
            </ol>
          </div>
        </section>

        <footer className="footer">
          Built with ❤️ · CognitionLab
        </footer>
      </main>
    </>
  );
}
