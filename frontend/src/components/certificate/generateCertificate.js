import jsPDF from "jspdf";

export function generateCertificate(userName,eventName,date){

  const doc = new jsPDF("landscape");

  doc.setFillColor(245,235,220);
  doc.rect(0,0,297,210,"F");

  doc.setFont("Times","Bold");
  doc.setFontSize(40);
  doc.text("Certificate of Participation",148,60,{align:"center"});

  doc.setFontSize(20);
  doc.setFont("Times","Normal");
  doc.text("This certificate is proudly presented to",148,90,{align:"center"});

  doc.setFontSize(32);
  doc.setFont("Times","Bold");
  doc.text(userName,148,110,{align:"center"});

  doc.setFontSize(20);
  doc.setFont("Times","Normal");
  doc.text(`For participating in`,148,130,{align:"center"});

  doc.setFontSize(24);
  doc.setFont("Times","Bold");
  doc.text(eventName,148,145,{align:"center"});

  doc.setFontSize(16);
  doc.text(`Date: ${date}`,148,170,{align:"center"});

  doc.save(`${eventName}-certificate.pdf`);
}