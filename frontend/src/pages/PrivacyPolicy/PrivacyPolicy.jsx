import "./PrivacyPolicy.css";

export default function PrivacyPolicy() {
  const sections = [
    { id: "section-1", title: "1. Information We Collect" },
    { id: "section-2", title: "2. How We Use Your Information" },
    { id: "section-3", title: "3. Legal Bases for Processing" },
    { id: "section-4", title: "4. Sharing and Disclosure" },
    { id: "section-5", title: "5. Cookies and Tracking" },
    { id: "section-6", title: "6. Third-Party Services" },
    { id: "section-7", title: "7. AI and Automated Processing" },
    { id: "section-8", title: "8. Data Retention" },
    { id: "section-9", title: "9. Data Security" },
    { id: "section-10", title: "10. International Transfers" },
    { id: "section-11", title: "11. Your Privacy Rights" },
    { id: "section-12", title: "12. Children’s Privacy" },
    { id: "section-13", title: "13. Third-Party Links" },
    { id: "section-14", title: "14. Changes to This Policy" },
    { id: "section-15", title: "15. Contact Information" },
  ];

  return (
    <div className="privacy-page">
      <div className="privacy-container">
        
        {/* Sidebar Nav */}
        <aside className="privacy-sidebar">
          <h3>Table of Contents</h3>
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
        <main className="privacy-main">
          <header className="privacy-header">
            <p className="privacy-kicker">Governance & Trust</p>
            <h1>Privacy Policy</h1>
            <p className="privacy-updated">Last Updated: May 16, 2026</p>
          </header>

          <div className="privacy-intro-text">
            <p>
              This Privacy Policy for Hubverse (“Hubverse,” “we,” “our,” or “us”) explains how we collect, use, disclose, process, and safeguard your information when you access or use our website, platform, applications, products, services, events, and related offerings (collectively, the “Services”).
            </p>
            <p style={{ marginTop: '16px' }}>
              By accessing or using Hubverse, you acknowledge that you have read and understood this Privacy Policy. For any questions, contact us at <a href="mailto:support@hubverse.in">support@hubverse.in</a>.
            </p>
          </div>

          <section id="section-1" className="privacy-section">
            <h2>1. INFORMATION WE COLLECT</h2>
            <h3>A. Information You Provide Directly</h3>
            <p>We may collect information that you voluntarily provide, including but not limited to:</p>
            <ul>
                <li>Full name, email address, and mobile number (Stored securely)</li>
                <li>Username, password, and profile data</li>
                <li>Educational institution details (Institute Name, Roll Number)</li>
                <li>Department, specialization, or academic year</li>
                <li>Organization or company information</li>
                <li>Billing, payment information, and transaction metadata</li>
                <li>Event registration details, uploaded files, and project submissions</li>
                <li>Feedback, support requests, or survey responses</li>
            </ul>
            <p><strong>Note:</strong> Payment transactions are processed via secure third-party gateways. Hubverse does not directly store complete debit or credit card information on its servers.</p>

            <h3>B. Information Automatically Collected</h3>
            <ul>
                <li>IP address, browser type, and version</li>
                <li>Device identifiers, model, and hardware details</li>
                <li>Operating system and log files</li>
                <li>Usage activity, timestamps, and referring URLs</li>
            </ul>

            <h3>C. Location Information</h3>
            <p>We may collect approximate or precise location information when permitted by your device settings to improve event experiences and security monitoring.</p>

            <h3>D. Information from Third Parties</h3>
            <p>We may receive data from authentication providers, event partners, analytics tools, and public databases.</p>
          </section>

          <section id="section-2" className="privacy-section">
            <h2>2. HOW WE USE YOUR INFORMATION</h2>
            <p>We process your information for purposes including:</p>
            <ul>
                <li>Creating and managing user accounts</li>
                <li>Facilitating event registrations and participation</li>
                <li>Managing payments, invoices, and financial records</li>
                <li>Improving platform functionality and user experience</li>
                <li>Monitoring and preventing fraud, abuse, or unauthorized access</li>
                <li>Complying with legal, regulatory, and contractual obligations</li>
            </ul>
          </section>

          <section id="section-3" className="privacy-section">
            <h2>3. LEGAL BASES FOR PROCESSING</h2>
            <p>We process personal information based on: your consent, performance of a contract, compliance with legal obligations, legitimate business interests, and protection of vital or public interests.</p>
          </section>

          <section id="section-4" className="privacy-section">
            <h2>4. SHARING AND DISCLOSURE OF INFORMATION</h2>
            <p>We may share your information with trusted categories of third parties such as cloud infrastructure, payment gateways, and analytics providers.</p>
            
            <div className="privacy-callout">
                <h4>Partner Data Sharing</h4>
                <p><strong>Hubverse may share your data with partnered organizations and event sponsors for academic and professional opportunities.</strong></p>
            </div>

            <h3>Business Transfers</h3>
            <p>In connection with any merger or sale of assets, your information may be transferred as part of the transaction.</p>
            
            <h3>Legal Compliance</h3>
            <p>We may disclose info to comply with laws, respond to governmental requests, or protect rights and safety.</p>
          </section>

          <section id="section-5" className="privacy-section">
            <h2>5. COOKIES AND TRACKING TECHNOLOGIES</h2>
            <p>Hubverse uses cookies and similar technologies to maintain sessions, remember preferences, and analyze platform traffic. You may configure browser settings to reject cookies, though some features may break.</p>
          </section>

          <section id="section-6" className="privacy-section">
            <h2>6. THIRD-PARTY SERVICES AND INTEGRATIONS</h2>
            <p>Our Services integrate with third-party platforms and APIs. We are not responsible for the privacy or security practices of these third parties.</p>
            
            <div className="privacy-callout highlight-red">
                <h4>⚠️ Payment Safety Disclaimer</h4>
                <p><strong>Hubverse is not responsible for any payment done to any third-party payment links, QR codes, or phone numbers provided by event organizers or external entities.</strong></p>
            </div>
          </section>

          <section id="section-7" className="privacy-section">
            <h2>7. ARTIFICIAL INTELLIGENCE AND AUTOMATED PROCESSING</h2>
            <p>Hubverse may utilize AI and machine learning to improve recommendations, analytics, and operational efficiency. Information processed through AI systems may be handled by authorized third-party infrastructure providers under strict security safeguards.</p>
          </section>

          <section id="section-8" className="privacy-section">
            <h2>8. DATA RETENTION</h2>
            <p>We retain personal information only for as long as necessary to fulfill service purposes, maintain operations, and comply with legal or regulatory obligations.</p>
          </section>

          <section id="section-9" className="privacy-section">
            <h2>9. DATA SECURITY</h2>
            <p>We implement technical and organizational safeguards including secure authentication, encryption, and regular monitoring. However, no internet transmission is 100% secure.</p>
          </section>

          <section id="section-10" className="privacy-section">
            <h2>10. INTERNATIONAL DATA TRANSFERS</h2>
            <p>Your information may be processed in locations outside your jurisdiction. We implement appropriate safeguards to ensure lawful and secure international transfers.</p>
          </section>

          <section id="section-11" className="privacy-section">
            <h2>11. YOUR PRIVACY RIGHTS</h2>
            <p>You may have rights to access, correct, delete, or restrict your data. Requests can be submitted to <a href="mailto:support@hubverse.in">support@hubverse.in</a>. Identity verification may be required.</p>
          </section>

          <section id="section-12" className="privacy-section">
            <h2>12. CHILDREN’S PRIVACY</h2>
            <p>Services are not directed toward children below the legal age. Improperly collected data will be deleted promptly upon discovery.</p>
          </section>

          <section id="section-13" className="privacy-section">
            <h2>13. THIRD-PARTY LINKS</h2>
            <p>Hubverse is not responsible for the content or practices of external websites linked within our Services. Accessing them is at your own risk.</p>
          </section>

          <section id="section-14" className="privacy-section">
            <h2>14. CHANGES TO THIS PRIVACY POLICY</h2>
            <p>We update this policy periodically. Updated versions will be posted here with a revised date. Continued use constitutes acceptance of the new terms.</p>
          </section>

          <section id="section-15" className="privacy-section">
            <h2>15. CONTACT INFORMATION</h2>
            <p>
                <strong>Hubverse</strong><br/>
                Hyderabad, Telangana, India<br/>
                Email: <a href="mailto:support@hubverse.in">support@hubverse.in</a><br/>
                Website: <a href="https://hubverse.in">hubverse.in</a>
            </p>
          </section>

        </main>
      </div>
    </div>
  );
}