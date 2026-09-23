import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

export const generateInvoice = (registration, event) => {
    // Only paid events/registrations have invoices
    const isPaid = Boolean(
        event?.is_paid ||
        event?.isPaidEvent ||
        (event?.price && Number(event.price) > 0) ||
        (event?.eventFee && Number(event.eventFee) > 0) ||
        (registration?.finalPrice && Number(registration.finalPrice) > 0) ||
        registration?.paymentId
    );

    if (!isPaid && (!registration?.finalPrice || Number(registration.finalPrice) <= 0) && !registration?.paymentId) {
        console.warn("Invoice generation skipped: Only paid events support invoices/receipts.");
        return;
    }

    const doc = new jsPDF();
    const primaryColor = [61, 45, 38]; // Hubverse Dark Brown
    const goldColor = [139, 90, 43];    // Hubverse Gold
    const mutedColor = [100, 100, 100];
    const successColor = [34, 139, 34];

    // eslint-disable-next-line no-control-regex
    const safeText = (text) => (text || '').toString().replace(/[^\x00-\x7F]/g, "");

    // --- EXECUTIVE HEADER (TOP BAR) ---
    doc.setFillColor(primaryColor[0], primaryColor[1], primaryColor[2]);
    doc.rect(0, 0, 210, 45, 'F');

    // Branding
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(26);
    doc.setFont(undefined, 'bold');
    doc.text("HUBVERSE", 14, 25);
    
    doc.setFontSize(9);
    doc.setFont(undefined, 'normal');
    doc.text("EMPOWERING CAMPUS EVENTS", 14, 32);

    // Title & Receipt Meta (Top Right)
    doc.setFontSize(16);
    doc.setFont(undefined, 'bold');
    doc.text("PAYMENT RECEIPT", 196, 22, { align: 'right' });
    
    doc.setFontSize(9);
    doc.setFont(undefined, 'normal');
    doc.text(`Receipt No: INV-${registration.id?.slice(-8).toUpperCase() || 'N/A'}`, 196, 28, { align: 'right' });
    doc.text(`Date: ${new Date().toLocaleDateString('en-GB')}`, 196, 33, { align: 'right' });
    doc.text(`Time: ${new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}`, 196, 38, { align: 'right' });

    // --- CONTENT SECTIONS ---
    
    // 👤 BILLED TO
    doc.setTextColor(goldColor[0], goldColor[1], goldColor[2]);
    doc.setFontSize(11);
    doc.setFont(undefined, 'bold');
    doc.text("BILLED TO", 14, 65);

    doc.setTextColor(primaryColor[0], primaryColor[1], primaryColor[2]);
    doc.setFontSize(10);
    doc.setFont(undefined, 'bold');
    doc.text(safeText(registration.name), 14, 72);
    doc.setFont(undefined, 'normal');
    doc.text(safeText(registration.email), 14, 77);
    doc.text(`User ID: ${safeText(registration.registration_data?.roll_no || registration.registration_data?.employee_id || 'N/A')}`, 14, 82);

    // 📌 EVENT DETAILS
    doc.setTextColor(goldColor[0], goldColor[1], goldColor[2]);
    doc.setFontSize(11);
    doc.setFont(undefined, 'bold');
    doc.text("EVENT DETAILS", 110, 65);

    doc.setTextColor(primaryColor[0], primaryColor[1], primaryColor[2]);
    doc.setFontSize(10);
    doc.setFont(undefined, 'bold');
    doc.text(safeText(event.title || event.name || 'Official Event'), 110, 72);
    
    doc.setFont(undefined, 'normal');
    doc.text(`Organizer: ${safeText(event.hostName || 'Hubverse Platform')}`, 110, 77);
    doc.text(`Venue: ${safeText(event.location || event.venue || 'TBD')}`, 110, 82);
    
    const eventDateStr = event.date?.toDate ? event.date.toDate().toLocaleDateString('en-GB') : (event.date ? new Date(event.date).toLocaleDateString('en-GB') : 'TBD');
    doc.text(`Event Date: ${eventDateStr}`, 110, 87);

    const currencyFormatter = new Intl.NumberFormat('en-IN', { 
        style: 'currency', 
        currency: 'INR',
        maximumFractionDigits: 0
    });

    // --- ITEM TABLE ---
    const tableColumn = ["ITEM / TICKET TYPE", "TIER", "QTY", "TOTAL"];
    const tableRows = [
        [
            safeText(event.title || event.name || 'Event Registration'),
            registration.membershipType || 'Standard',
            "1",
            currencyFormatter.format(registration.finalPrice || 0)
        ]
    ];

    autoTable(doc, {
        head: [tableColumn],
        body: tableRows,
        startY: 95,
        theme: 'striped',
        headStyles: { fillColor: primaryColor, textColor: [255, 255, 255], fontSize: 9, fontStyle: 'bold' },
        bodyStyles: { fontSize: 10, cellPadding: 6, textColor: primaryColor },
        columnStyles: { 0: { cellWidth: 90 }, 1: { halign: 'center' }, 2: { halign: 'center' }, 3: { halign: 'right', fontStyle: 'bold' } },
        alternateRowStyles: { fillColor: [250, 248, 245] }
    });

    // --- TOTAL SECTION ---
    let finalY = doc.lastAutoTable.finalY + 10;
    
    doc.setFontSize(10);
    doc.setTextColor(mutedColor[0], mutedColor[1], mutedColor[2]);
    doc.text("Subtotal:", 140, finalY);
    doc.text(currencyFormatter.format(registration.finalPrice || 0), 196, finalY, { align: 'right' });
    
    doc.text("GST (0%):", 140, finalY + 5);
    doc.text("INR 0", 196, finalY + 5, { align: 'right' });
    
    doc.setDrawColor(200);
    doc.line(140, finalY + 8, 196, finalY + 8);
    
    doc.setFontSize(12);
    doc.setTextColor(primaryColor[0], primaryColor[1], primaryColor[2]);
    doc.setFont(undefined, 'bold');
    doc.text("Total Paid:", 140, finalY + 14);
    doc.setTextColor(goldColor[0], goldColor[1], goldColor[2]);
    doc.text(currencyFormatter.format(registration.finalPrice || 0), 196, finalY + 14, { align: 'right' });

    // --- TRANSACTION & VERIFICATION ---
    finalY += 30;
    
    doc.setFontSize(9);
    doc.setTextColor(mutedColor[0], mutedColor[1], mutedColor[2]);
    doc.setFont(undefined, 'bold');
    doc.text("TRANSACTION DETAILS", 14, finalY);
    
    doc.setFont(undefined, 'normal');
    doc.text(`Payment Method: Razorpay Secured Online`, 14, finalY + 7);
    doc.text(`Transaction ID: ${registration.paymentId || 'N/A'}`, 14, finalY + 12);
    doc.text(`Order ID: ${registration.orderId || 'ORD-' + registration.id?.slice(0,8).toUpperCase()}`, 14, finalY + 17);
    doc.text(`Status: COMPLETED / SUCCESSFUL`, 14, finalY + 22);

    // PREMIUM VERIFIED BADGE
    const badgeX = 145;
    const badgeY = finalY - 5;
    doc.setDrawColor(successColor[0], successColor[1], successColor[2]);
    doc.setLineWidth(1.2);
    doc.rect(badgeX, badgeY, 51, 22);
    
    doc.setTextColor(successColor[0], successColor[1], successColor[2]);
    doc.setFontSize(15);
    doc.setFont(undefined, 'bold');
    doc.text("VERIFIED", badgeX + 10, badgeY + 10);
    doc.setFontSize(7);
    doc.text("PAYMENT SECURED BY HUBVERSE", badgeX + 7, badgeY + 17);

    // --- FOOTER SECTION ---
    doc.setDrawColor(230);
    doc.line(14, 270, 196, 270);
    
    doc.setFontSize(8);
    doc.setTextColor(mutedColor[0], mutedColor[1], mutedColor[2]);
    doc.setFont(undefined, 'bold');
    doc.text("SUPPORT & CONTACT", 14, 275);
    doc.setFont(undefined, 'normal');
    doc.text("Email: support@hubverse.in | Web: hubverse-8d4e2.web.app", 14, 280);
    
    doc.setFontSize(7);
    doc.text("Notice: This is a computer-generated receipt. No physical signature is required.", 14, 287);
    doc.text(`Doc ID: HB-${registration.id?.slice(0,12).toUpperCase()}`, 196, 287, { align: 'right' });

    const eventName = (event.title || event.name || 'Event').replace(/\s+/g, '_');
    const userName = (registration.name || 'User').replace(/\s+/g, '_');
    doc.save(`Hubverse_Receipt_${eventName}_${userName}.pdf`);
};

const mutedColor = [150, 150, 150];
