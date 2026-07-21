import "./Terms.css";

export default function Terms() {
  const sections = [
    { id: "section-1", title: "1. Acceptance of Terms" },
    { id: "section-2", title: "2. User Eligibility" },
    { id: "section-3", title: "3. Account Responsibility" },
    { id: "section-4", title: "4. Event Participation" },
    { id: "section-5", title: "5. Payments & Refunds" },
    { id: "section-6", title: "6. Intellectual Property" },
    { id: "section-7", title: "7. User Conduct" },
    { id: "section-8", title: "8. Prohibited Activities" },
    { id: "section-9", title: "9. Limitation of Liability" },
    { id: "section-10", title: "10. Indemnification" },
    { id: "section-11", title: "11. Third-Party Links" },
    { id: "section-12", title: "12. Termination" },
    { id: "section-13", title: "13. Governing Law" },
    { id: "section-14", title: "14. Changes to Terms" },
    { id: "section-15", title: "15. Contact Us" },
  ];

  return (
    <div className="terms-page">
      <div className="terms-container">
        
        {/* Sidebar Nav */}
        <aside className="terms-sidebar">
          <h3>Agreement Sections</h3>
          <nav>
            <ul>
              {sections.map((s) => (
                <li key={s.id}>
                  <a href={`#${s.id}`}>{s.title}</a>
                </li>
              ))}
            </ul>
          </nav>
        </aside>

        {/* Content Area */}
        <main className="terms-main-card">
          <header className="terms-header">
            <p className="terms-kicker">Legal Terms</p>
            <h1>Terms of Service</h1>
            <p className="terms-updated">Effective Date: May 16, 2026</p>
          </header>

          <div className="terms-intro-text">
            <p>
              Welcome to Hubverse. By accessing or using our platform, applications, and services, you agree to comply with and be bound by the following Terms of Service. Please read these terms carefully before using the platform.
            </p>
          </div>

          <section id="section-1" className="terms-section">
            <h2>1. ACCEPTANCE OF TERMS</h2>
            <p>By registering for an account, participating in events, or using any part of the Hubverse Services, you enter into a legally binding agreement with Hubverse. If you do not agree to these terms, you must not access or use the platform.</p>
          </section>

          <section id="section-2" className="terms-section">
            <h2>2. USER ELIGIBILITY</h2>
            <p>You must be at least the age of majority in your jurisdiction to create an account. If you are a student, you represent that you are currently enrolled in an educational institution or are an alumnus. Hubverse reserves the right to verify your identity and institutional affiliation.</p>
          </section>

          <section id="section-3" className="terms-section">
            <h2>3. ACCOUNT RESPONSIBILITY</h2>
            <p>You are responsible for maintaining the confidentiality of your login credentials. You are solely responsible for all activities that occur under your account. You must notify us immediately of any unauthorized use or security breach.</p>
          </section>

          <section id="section-4" className="terms-section">
            <h2>4. EVENT PARTICIPATION</h2>
            <p>Hubverse facilitates event discovery and registration. Organizers are solely responsible for the content, management, and execution of their events. Registration does not guarantee participation if event capacity is reached or if the organizer modifies entry requirements.</p>
          </section>

          <section id="section-5" className="terms-section">
            <h2>5. PAYMENTS & REFUNDS</h2>
            <p>Event fees are processed through authorized payment gateways. Hubverse is a facilitator and does not directly handle refund requests unless specified. Refund policies are determined by the individual event organizers. Hubverse is not liable for financial disputes between organizers and participants.</p>
            
            <div className="terms-callout highlight-red">
                <h4>⚠️ CRITICAL PAYMENT WARNING</h4>
                <p><strong>Hubverse is NOT responsible for any payments made to third-party payment links, QR codes, or phone numbers provided by event organizers outside of our official payment gateway. Users engage in such transactions at their own risk.</strong></p>
            </div>
          </section>

          <section id="section-6" className="terms-section">
            <h2>6. INTELLECTUAL PROPERTY</h2>
            <p>All platform content, logos, trademarks, and software are the property of Hubverse or its licensors. You may not reproduce, distribute, or modify any part of the platform without explicit written consent.</p>
          </section>

          <section id="section-7" className="terms-section">
            <h2>7. USER CONDUCT</h2>
            <p>Users must behave professionally and respectfully. Any form of harassment, hate speech, or misconduct during events or on platform communication channels will result in immediate account termination.</p>
          </section>

          <section id="section-8" className="terms-section">
            <h2>8. PROHIBITED ACTIVITIES</h2>
            <p>You may not: (a) Attempt to hack or breach platform security; (b) Scrap data using automated tools; (c) Post fraudulent or deceptive event listings; (d) Use the platform for any illegal activities.</p>
          </section>

          <section id="section-9" className="terms-section">
            <h2>9. LIMITATION OF LIABILITY</h2>
            <p>Hubverse provides the platform "as is." We are not liable for any direct, indirect, incidental, or consequential damages resulting from your use of the services, event participation, or data loss.</p>
          </section>

          <section id="section-10" className="terms-section">
            <h2>10. INDEMNIFICATION</h2>
            <p>You agree to indemnify and hold Hubverse harmless from any claims, losses, or expenses (including legal fees) arising from your breach of these terms or your violation of any third-party rights.</p>
          </section>

          <section id="section-11" className="terms-section">
            <h2>11. THIRD-PARTY LINKS</h2>
            <p>The Services may contain links to external websites. We do not endorse or assume responsibility for the content, privacy policies, or practices of third-party sites.</p>
          </section>

          <section id="section-12" className="terms-section">
            <h2>12. TERMINATION</h2>
            <p>Hubverse reserves the right to suspend or terminate your account at any time, with or without notice, for violation of these terms or for any other reason deemed necessary for platform safety.</p>
          </section>

          <section id="section-13" className="terms-section">
            <h2>13. GOVERNING LAW</h2>
            <p>These terms are governed by the laws of India. Any disputes arising from these terms shall be subject to the exclusive jurisdiction of the courts in Hyderabad, Telangana.</p>
          </section>

          <section id="section-14" className="terms-section">
            <h2>14. CHANGES TO TERMS</h2>
            <p>We may modify these terms at any time. Updated versions will be posted on this page. Your continued use of the platform after changes are posted constitutes your acceptance of the new terms.</p>
          </section>

          <section id="section-15" className="terms-section">
            <h2>15. CONTACT US</h2>
            <p>
                If you have any questions regarding these Terms, please contact us at:<br/><br/>
                <strong>Hubverse Legal Team</strong><br/>
                Hyderabad, Telangana, India<br/>
                Email: <a href="mailto:support@hubverse.in">support@hubverse.in</a>
            </p>
          </section>

        </main>
      </div>
    </div>
  );
}