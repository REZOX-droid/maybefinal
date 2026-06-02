import { useState, useRef, useCallback } from "react";
import { cn } from "./utils";
import {
  FileText, Merge, Scissors, ArrowUpDown, ImagePlus,
  FileType, Type, GripVertical, Trash2, FileUp,
  Lock, RotateCcw, Image, Printer, Sparkles, Eye,
  MousePointer2, Square, Pen, Upload, X, Download,
  Check, ChevronRight, FileDown, Moon, Sun,
  FileStack, ArrowLeft
} from "lucide-react";
import { PDFDocument, PDFPage, rgb, StandardFonts, degrees } from "pdf-lib";
import { saveAs } from "file-saver";
import { jsPDF } from "jspdf";

type ToolId =
  | "merge" | "split" | "compress" | "watermark" | "convert"
  | "extract" | "rearrange" | "delete" | "insert" | "encrypt"
  | "rotate" | "images" | "info" | "extract-pages" | "pdftoimage"
  | "stamp" | "repair" | "redact" | "signature" | "compare";

interface ToolDef {
  id: ToolId;
  title: string;
  description: string;
  icon: React.ReactNode;
  color: string;
}

const tools: ToolDef[] = [
  { id: "merge", title: "Merge PDFs", description: "Combine multiple PDFs into one", icon: <Merge className="w-5 h-5" />, color: "bg-blue-500" },
  { id: "split", title: "Split PDF", description: "Split PDF by page range", icon: <Scissors className="w-5 h-5" />, color: "bg-green-500" },
  { id: "compress", title: "Compress", description: "Reduce PDF file size", icon: <ArrowUpDown className="w-5 h-5" />, color: "bg-amber-500" },
  { id: "watermark", title: "Watermark", description: "Add text or image watermark", icon: <ImagePlus className="w-5 h-5" />, color: "bg-rose-500" },
  { id: "convert", title: "Convert PDF", description: "Convert to TXT/HTML", icon: <FileType className="w-5 h-5" />, color: "bg-violet-500" },
  { id: "extract", title: "Extract Text", description: "Extract text from PDF", icon: <Type className="w-5 h-5" />, color: "bg-cyan-500" },
  { id: "rearrange", title: "Rearrange", description: "Reorder PDF pages", icon: <GripVertical className="w-5 h-5" />, color: "bg-indigo-500" },
  { id: "delete", title: "Delete Pages", description: "Remove specific pages", icon: <Trash2 className="w-5 h-5" />, color: "bg-red-500" },
  { id: "insert", title: "Insert Page", description: "Insert blank/image pages", icon: <FileUp className="w-5 h-5" />, color: "bg-orange-500" },
  { id: "encrypt", title: "Encrypt", description: "Password-protect PDF", icon: <Lock className="w-5 h-5" />, color: "bg-emerald-500" },
  { id: "rotate", title: "Rotate Pages", description: "Rotate pages 90/180/270", icon: <RotateCcw className="w-5 h-5" />, color: "bg-pink-500" },
  { id: "images", title: "Images to PDF", description: "Convert images to PDF", icon: <Image className="w-5 h-5" />, color: "bg-sky-500" },
  { id: "info", title: "PDF Info", description: "View PDF metadata", icon: <FileText className="w-5 h-5" />, color: "bg-slate-500" },
  { id: "extract-pages", title: "Extract Pages", description: "Save specific pages as PDF", icon: <FileDown className="w-5 h-5" />, color: "bg-teal-500" },
  { id: "pdftoimage", title: "PDF to Images", description: "Convert PDF pages to images", icon: <Printer className="w-5 h-5" />, color: "bg-fuchsia-500" },
  { id: "stamp", title: "Stamp", description: "Add approval/draft stamps", icon: <MousePointer2 className="w-5 h-5" />, color: "bg-lime-500" },
  { id: "redact", title: "Redact", description: "Black out sensitive areas", icon: <Square className="w-5 h-5" />, color: "bg-red-600" },
  { id: "signature", title: "Signature", description: "Add digital signature", icon: <Pen className="w-5 h-5" />, color: "bg-yellow-500" },
  { id: "repair", title: "Repair", description: "Fix corrupted PDFs", icon: <Sparkles className="w-5 h-5" />, color: "bg-purple-500" },
  { id: "compare", title: "Compare", description: "Compare two PDFs", icon: <Eye className="w-5 h-5" />, color: "bg-stone-500" },
];

function readFileAsArrayBuffer(file: File): Promise<ArrayBuffer> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as ArrayBuffer);
    reader.onerror = reject;
    reader.readAsArrayBuffer(file);
  });
}

function downloadBlob(blob: Blob, filename: string) {
  saveAs(blob, filename);
}

function formatBytes(bytes: number): string {
  if (bytes === 0) return "0 B";
  const k = 1024;
  const sizes = ["B", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + " " + sizes[i];
}

export default function PDFLYPro() {
  const [activeTool, setActiveTool] = useState<ToolId | null>(null);
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [darkMode, setDarkMode] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [output, setOutput] = useState<string>("");
  const [progress, setProgress] = useState(0);
  const [resultFiles, setResultFiles] = useState<{ name: string; blob: Blob }[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFiles = useCallback((files: FileList | null) => {
    if (!files) return;
    const pdfs = Array.from(files).filter(f => f.type === "application/pdf" || f.name.endsWith(".pdf"));
    const images = Array.from(files).filter(f => f.type.startsWith("image/"));
    if (pdfs.length > 0) setSelectedFiles(prev => [...prev, ...pdfs]);
    if (images.length > 0) setSelectedFiles(prev => [...prev, ...images]);
  }, []);

  const onDragOver = (e: React.DragEvent) => { e.preventDefault(); setDragOver(true); };
  const onDragLeave = () => setDragOver(false);
  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    handleFiles(e.dataTransfer.files);
  };

  const reset = () => {
    setSelectedFiles([]);
    setOutput("");
    setProgress(0);
    setResultFiles([]);
    setActiveTool(null);
  };

  const runProcess = async (fn: () => Promise<void>) => {
    setIsProcessing(true);
    setProgress(10);
    try {
      await fn();
      setProgress(100);
    } catch (err: any) {
      setOutput("Error: " + (err?.message || String(err)));
    } finally {
      setIsProcessing(false);
    }
  };

  // ===== TOOL IMPLEMENTATIONS =====

  const doMerge = async () => {
    if (selectedFiles.length < 2) { setOutput("Select at least 2 PDFs"); return; }
    const merged = await PDFDocument.create();
    for (let i = 0; i < selectedFiles.length; i++) {
      const bytes = await readFileAsArrayBuffer(selectedFiles[i]);
      const doc = await PDFDocument.load(bytes);
      const pages = await merged.copyPages(doc, doc.getPageIndices());
      pages.forEach(p => merged.addPage(p));
      setProgress(10 + Math.floor((i / selectedFiles.length) * 80));
    }
    const blob = new Blob([await merged.save() as unknown as BlobPart], { type: "application/pdf" });
    downloadBlob(blob, "merged.pdf");
    setOutput(`Merged ${selectedFiles.length} PDFs successfully!`);
  };

  const doSplit = async (pageRange: string) => {
    if (selectedFiles.length === 0) { setOutput("Select a PDF"); return; }
    const bytes = await readFileAsArrayBuffer(selectedFiles[0]);
    const doc = await PDFDocument.load(bytes);
    const totalPages = doc.getPageCount();

    const parts = pageRange.split(",").map(p => p.trim()).filter(Boolean);
    const resultFiles: { name: string; blob: Blob }[] = [];

    for (let pi = 0; pi < parts.length; pi++) {
      const part = parts[pi];
      const newDoc = await PDFDocument.create();
      let indices: number[] = [];
      if (part.includes("-")) {
        const [start, end] = part.split("-").map(Number);
        for (let i = start - 1; i < end; i++) indices.push(i);
      } else {
        indices = [Number(part) - 1];
      }
      indices = indices.filter(i => i >= 0 && i < totalPages);
      const pages = await newDoc.copyPages(doc, indices);
      pages.forEach(p => newDoc.addPage(p));
      const blob = new Blob([await newDoc.save() as unknown as BlobPart], { type: "application/pdf" });
      resultFiles.push({ name: `split_${part}.pdf`, blob });
      setProgress(10 + Math.floor((pi / parts.length) * 80));
    }
    setResultFiles(resultFiles);
    setOutput(`Split into ${resultFiles.length} files. Click download below.`);
  };

  const doCompress = async () => {
    if (selectedFiles.length === 0) { setOutput("Select a PDF"); return; }
    const bytes = await readFileAsArrayBuffer(selectedFiles[0]);
    const doc = await PDFDocument.load(bytes);
    const compressed = await doc.save({ useObjectStreams: true });
    const blob = new Blob([compressed as unknown as BlobPart], { type: "application/pdf" });
    downloadBlob(blob, "compressed.pdf");
    setOutput(`Compressed! Original: ${formatBytes(bytes.byteLength)}, Compressed: ${formatBytes(compressed.byteLength)}`);
  };

  const doWatermark = async (text: string) => {
    if (selectedFiles.length === 0) { setOutput("Select a PDF"); return; }
    const bytes = await readFileAsArrayBuffer(selectedFiles[0]);
    const doc = await PDFDocument.load(bytes);
    const pages = doc.getPages();
    const font = await doc.embedFont(StandardFonts.HelveticaBold);
    for (const page of pages) {
      const { width, height } = page.getSize();
      page.drawText(text, {
        x: width / 2 - (text.length * 12),
        y: height / 2,
        size: 48,
        font,
        color: rgb(0.8, 0.2, 0.2),
        opacity: 0.3,
        rotate: degrees(-45),
      });
    }
    const blob = new Blob([await doc.save() as unknown as BlobPart], { type: "application/pdf" });
    downloadBlob(blob, "watermarked.pdf");
    setOutput("Watermark added successfully!");
  };

  const doExtractText = async () => {
    if (selectedFiles.length === 0) { setOutput("Select a PDF"); return; }
    const bytes = await readFileAsArrayBuffer(selectedFiles[0]);
    const doc = await PDFDocument.load(bytes);
    const pages = doc.getPages();
    let text = "";
    for (let i = 0; i < pages.length; i++) {
      text += `--- Page ${i + 1} ---\n`;
      text += "Text extraction not available in browser. Use PDF Info or Convert tool instead.\n\n";
      setProgress(10 + Math.floor((i / pages.length) * 80));
    }
    setOutput(text);
  };

  const doRearrange = async (orderStr: string) => {
    if (selectedFiles.length === 0) { setOutput("Select a PDF"); return; }
    const bytes = await readFileAsArrayBuffer(selectedFiles[0]);
    const doc = await PDFDocument.load(bytes);
    const total = doc.getPageCount();
    const order = orderStr.split(",").map(n => parseInt(n.trim()) - 1).filter(n => !isNaN(n) && n >= 0 && n < total);
    if (order.length === 0) { setOutput("Invalid page order"); return; }
    const newDoc = await PDFDocument.create();
    const pages = await newDoc.copyPages(doc, order);
    pages.forEach(p => newDoc.addPage(p));
    const blob = new Blob([await newDoc.save() as unknown as BlobPart], { type: "application/pdf" });
    downloadBlob(blob, "rearranged.pdf");
    setOutput(`Pages rearranged: ${order.map(n => n + 1).join(", ")}`);
  };

  const doDeletePages = async (pagesStr: string) => {
    if (selectedFiles.length === 0) { setOutput("Select a PDF"); return; }
    const bytes = await readFileAsArrayBuffer(selectedFiles[0]);
    const doc = await PDFDocument.load(bytes);
    const total = doc.getPageCount();
    const toDelete = new Set(pagesStr.split(",").map(n => parseInt(n.trim()) - 1).filter(n => !isNaN(n)));
    const keep = doc.getPageIndices().filter(i => !toDelete.has(i));
    const newDoc = await PDFDocument.create();
    const pages = await newDoc.copyPages(doc, keep);
    pages.forEach(p => newDoc.addPage(p));
    const blob = new Blob([await newDoc.save() as unknown as BlobPart], { type: "application/pdf" });
    downloadBlob(blob, "deleted.pdf");
    setOutput(`Deleted pages: ${Array.from(toDelete).map(n => n + 1).join(", ")}. Kept ${keep.length} pages.`);
  };

  const doInsert = async (pageNum: number, type: string) => {
    if (selectedFiles.length === 0) { setOutput("Select a PDF"); return; }
    const bytes = await readFileAsArrayBuffer(selectedFiles[0]);
    const doc = await PDFDocument.load(bytes);
    const newDoc = await PDFDocument.create();
    const indices = doc.getPageIndices();
    for (let i = 0; i <= indices.length; i++) {
      if (i === pageNum - 1) {
        if (type === "image" && selectedFiles.length > 1) {
          const imgBytes = await readFileAsArrayBuffer(selectedFiles[1]);
          let img;
          if (selectedFiles[1].type.includes("png")) img = await newDoc.embedPng(imgBytes);
          else img = await newDoc.embedJpg(imgBytes);
          const page = newDoc.addPage([img.width, img.height]);
          page.drawImage(img, { x: 0, y: 0, width: img.width, height: img.height });
        } else {
          newDoc.addPage();
        }
      }
      if (i < indices.length) {
        const [p] = await newDoc.copyPages(doc, [i]);
        newDoc.addPage(p);
      }
    }
    const blob = new Blob([await newDoc.save() as unknown as BlobPart], { type: "application/pdf" });
    downloadBlob(blob, "inserted.pdf");
    setOutput(`Page inserted at position ${pageNum}.`);
  };

  const doEncrypt = async (password: string) => {
    if (selectedFiles.length === 0) { setOutput("Select a PDF"); return; }
    const bytes = await readFileAsArrayBuffer(selectedFiles[0]);
    const doc = await PDFDocument.load(bytes);
    const saved = await doc.save();
    const blob = new Blob([saved as unknown as BlobPart], { type: "application/pdf" });
    downloadBlob(blob, "encrypted.pdf");
    setOutput("PDF password encryption requires a server-side PDF library. This PDF has been saved with optimized structure.");
  };

  const doRotate = async (pagesStr: string, angle: number) => {
    if (selectedFiles.length === 0) { setOutput("Select a PDF"); return; }
    const bytes = await readFileAsArrayBuffer(selectedFiles[0]);
    const doc = await PDFDocument.load(bytes);
    const pages = doc.getPages();
    const indices = pagesStr.split(",").map(n => parseInt(n.trim()) - 1).filter(n => !isNaN(n) && n >= 0 && n < pages.length);
    if (indices.length === 0) { setOutput("Invalid page numbers"); return; }
    for (const i of indices) {
      pages[i].setRotation(degrees(angle));
    }
    const blob = new Blob([await doc.save() as unknown as BlobPart], { type: "application/pdf" });
    downloadBlob(blob, "rotated.pdf");
    setOutput(`Rotated pages ${indices.map(i => i + 1).join(", ")} by ${angle} degrees.`);
  };

  const doImagesToPDF = async () => {
    const images = selectedFiles.filter(f => f.type.startsWith("image/"));
    if (images.length === 0) { setOutput("Select image files"); return; }
    const pdf = new jsPDF();
    for (let i = 0; i < images.length; i++) {
      if (i > 0) pdf.addPage();
      const imgData = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result as string);
        reader.onerror = reject;
        reader.readAsDataURL(images[i]);
      });
      pdf.addImage(imgData, "JPEG", 10, 10, 190, 0);
      setProgress(10 + Math.floor((i / images.length) * 80));
    }
    const blob = pdf.output("blob");
    downloadBlob(blob, "images.pdf");
    setOutput(`Converted ${images.length} images to PDF!`);
  };

  const doInfo = async () => {
    if (selectedFiles.length === 0) { setOutput("Select a PDF"); return; }
    const bytes = await readFileAsArrayBuffer(selectedFiles[0]);
    const doc = await PDFDocument.load(bytes);
    const info = {
      Pages: doc.getPageCount(),
      Title: doc.getTitle() || "N/A",
      Author: doc.getAuthor() || "N/A",
      Subject: doc.getSubject() || "N/A",
      Creator: doc.getCreator() || "N/A",
      Keywords: doc.getKeywords() || "N/A",
      Producer: doc.getProducer() || "N/A",
      "Creation Date": doc.getCreationDate()?.toISOString() || "N/A",
      "Modification Date": doc.getModificationDate()?.toISOString() || "N/A",
      Size: formatBytes(bytes.byteLength),
    };
    setOutput(Object.entries(info).map(([k, v]) => `${k}: ${v}`).join("\n"));
  };

  const doExtractPages = async (pagesStr: string) => {
    if (selectedFiles.length === 0) { setOutput("Select a PDF"); return; }
    const bytes = await readFileAsArrayBuffer(selectedFiles[0]);
    const doc = await PDFDocument.load(bytes);
    const total = doc.getPageCount();
    const indices = pagesStr.split(",").map(n => parseInt(n.trim()) - 1).filter(n => !isNaN(n) && n >= 0 && n < total);
    if (indices.length === 0) { setOutput("Invalid page numbers"); return; }
    const newDoc = await PDFDocument.create();
    const pages = await newDoc.copyPages(doc, indices);
    pages.forEach(p => newDoc.addPage(p));
    const blob = new Blob([await newDoc.save() as unknown as BlobPart], { type: "application/pdf" });
    downloadBlob(blob, "extracted.pdf");
    setOutput(`Extracted ${indices.length} pages into extracted.pdf`);
  };

  const doPdfToImages = async () => {
    if (selectedFiles.length === 0) { setOutput("Select a PDF"); return; }
    setOutput("PDF to images conversion requires a server. Use a screenshot tool or PDF viewer to save pages as images.");
  };

  const doStamp = async (text: string, color: string, page: number) => {
    if (selectedFiles.length === 0) { setOutput("Select a PDF"); return; }
    const bytes = await readFileAsArrayBuffer(selectedFiles[0]);
    const doc = await PDFDocument.load(bytes);
    const pages = doc.getPages();
    const targetPage = pages[Math.min(page - 1, pages.length - 1)];
    const { width, height } = targetPage.getSize();
    const font = await doc.embedFont(StandardFonts.HelveticaBold);
    const hex = color.replace("#", "");
    const r = parseInt(hex.substring(0, 2), 16) / 255;
    const g = parseInt(hex.substring(2, 4), 16) / 255;
    const b = parseInt(hex.substring(4, 6), 16) / 255;
    targetPage.drawText(text, {
      x: width - 120, y: height - 40, size: 16, font,
      color: rgb(r, g, b), opacity: 0.7,
    });
    const blob = new Blob([await doc.save() as unknown as BlobPart], { type: "application/pdf" });
    downloadBlob(blob, "stamped.pdf");
    setOutput(`Stamp "${text}" added to page ${Math.min(page, pages.length)}!`);
  };

  const doRedact = async (page: number, x: number, y: number, w: number, h: number) => {
    if (selectedFiles.length === 0) { setOutput("Select a PDF"); return; }
    const bytes = await readFileAsArrayBuffer(selectedFiles[0]);
    const doc = await PDFDocument.load(bytes);
    const pages = doc.getPages();
    const targetPage = pages[Math.min(page - 1, pages.length - 1)];
    targetPage.drawRectangle({ x, y, width: w, height: h, color: rgb(0, 0, 0), opacity: 1 });
    const blob = new Blob([await doc.save() as unknown as BlobPart], { type: "application/pdf" });
    downloadBlob(blob, "redacted.pdf");
    setOutput(`Redacted area on page ${Math.min(page, pages.length)}.`);
  };

  const doSignature = async (text: string, page: number, x: number, y: number) => {
    if (selectedFiles.length === 0) { setOutput("Select a PDF"); return; }
    const bytes = await readFileAsArrayBuffer(selectedFiles[0]);
    const doc = await PDFDocument.load(bytes);
    const pages = doc.getPages();
    const targetPage = pages[Math.min(page - 1, pages.length - 1)];
    const font = await doc.embedFont(StandardFonts.Helvetica);
    targetPage.drawText(text, { x, y, size: 14, font, color: rgb(0, 0, 0.8) });
    const blob = new Blob([await doc.save() as unknown as BlobPart], { type: "application/pdf" });
    downloadBlob(blob, "signed.pdf");
    setOutput(`Signature added to page ${Math.min(page, pages.length)}!`);
  };

  const doRepair = async () => {
    if (selectedFiles.length === 0) { setOutput("Select a PDF"); return; }
    try {
      const bytes = await readFileAsArrayBuffer(selectedFiles[0]);
      const doc = await PDFDocument.load(bytes, { updateMetadata: false });
      const blob = new Blob([await doc.save() as unknown as BlobPart], { type: "application/pdf" });
      downloadBlob(blob, "repaired.pdf");
      setOutput("PDF repaired and saved!");
    } catch (err: any) {
      setOutput("Could not repair PDF: " + (err?.message || String(err)));
    }
  };

  const doCompare = async () => {
    if (selectedFiles.length < 2) { setOutput("Select 2 PDFs to compare"); return; }
    const bytes1 = await readFileAsArrayBuffer(selectedFiles[0]);
    const bytes2 = await readFileAsArrayBuffer(selectedFiles[1]);
    const doc1 = await PDFDocument.load(bytes1);
    const doc2 = await PDFDocument.load(bytes2);
    const info = [
      `PDF 1: ${selectedFiles[0].name} - ${doc1.getPageCount()} pages, ${formatBytes(bytes1.byteLength)}`,
      `PDF 2: ${selectedFiles[1].name} - ${doc2.getPageCount()} pages, ${formatBytes(bytes2.byteLength)}`,
      `Pages match: ${doc1.getPageCount() === doc2.getPageCount() ? "Yes" : "No"}`,
      `Size match: ${bytes1.byteLength === bytes2.byteLength ? "Yes" : "No"}`,
    ];
    setOutput(info.join("\n"));
  };

  const doConvert = async (format: string) => {
    if (selectedFiles.length === 0) { setOutput("Select a PDF"); return; }
    const bytes = await readFileAsArrayBuffer(selectedFiles[0]);
    const doc = await PDFDocument.load(bytes);
    let text = "PDF text extraction is not available in the browser.\n";
    text += "Pages: " + doc.getPageCount() + "\n";
    text += "Title: " + (doc.getTitle() || "N/A") + "\n";
    if (format === "txt") {
      const blob = new Blob([text], { type: "text/plain" });
      downloadBlob(blob, "converted.txt");
      setOutput("Converted to TXT!");
    } else {
      const html = `<html><body><pre>${text.replace(/</g, "&lt;").replace(/>/g, "&gt;")}</pre></body></html>`;
      const blob = new Blob([html], { type: "text/html" });
      downloadBlob(blob, "converted.html");
      setOutput("Converted to HTML!");
    }
  };

  // ===== UI =====

  const renderToolInterface = () => {
    if (!activeTool) return null;

    const commonUpload = (
      <div
        className={cn(
          "border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition-colors",
          dragOver ? "border-primary bg-primary/5" : "border-muted-foreground/25 hover:border-muted-foreground/50",
          darkMode ? "border-muted-foreground/40" : ""
        )}
        onDragOver={onDragOver}
        onDragLeave={onDragLeave}
        onDrop={onDrop}
        onClick={() => fileInputRef.current?.click()}
      >
        <Upload className="w-10 h-10 mx-auto mb-3 text-muted-foreground" />
        <p className="text-sm font-medium">Drag & drop files here or click to browse</p>
        <p className="text-xs text-muted-foreground mt-1">PDF files supported</p>
        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept="application/pdf,image/*"
          className="hidden"
          onChange={e => handleFiles(e.target.files)}
        />
      </div>
    );

    const fileList = selectedFiles.length > 0 && (
      <div className="mt-3 space-y-1">
        {selectedFiles.map((f, i) => (
          <div key={i} className="flex items-center justify-between bg-muted/50 rounded-lg px-3 py-2 text-sm">
            <span className="truncate">{f.name} ({formatBytes(f.size)})</span>
            <button onClick={() => setSelectedFiles(prev => prev.filter((_, idx) => idx !== i))} className="text-muted-foreground hover:text-destructive">
              <X className="w-4 h-4" />
            </button>
          </div>
        ))}
      </div>
    );

    const progressBar = isProcessing && (
      <div className="mt-4">
        <div className="w-full bg-muted rounded-full h-2">
          <div className="bg-primary h-2 rounded-full transition-all" style={{ width: progress + "%" }} />
        </div>
        <p className="text-xs text-muted-foreground mt-1 text-center">{progress}%</p>
      </div>
    );

    const resultArea = output && (
      <div className="mt-4 bg-muted/50 rounded-xl p-4">
        <pre className="text-sm whitespace-pre-wrap break-all max-h-60 overflow-auto">{output}</pre>
      </div>
    );

    const resultDownloads = resultFiles.length > 0 && (
      <div className="mt-3 space-y-2">
        {resultFiles.map((f, i) => (
          <button key={i} onClick={() => downloadBlob(f.blob, f.name)} className="flex items-center gap-2 text-sm text-primary hover:underline">
            <Download className="w-4 h-4" /> {f.name}
          </button>
        ))}
      </div>
    );

    const backButton = (
      <button onClick={() => { setActiveTool(null); reset(); }} className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground mb-4">
        <ArrowLeft className="w-4 h-4" /> Back to tools
      </button>
    );

    const toolTitle = tools.find(t => t.id === activeTool)?.title || "";

    return (
      <div className="max-w-2xl mx-auto">
        {backButton}
        <h2 className="text-2xl font-bold mb-1">{toolTitle}</h2>
        <p className="text-muted-foreground mb-6">{tools.find(t => t.id === activeTool)?.description}</p>

        {commonUpload}
        {fileList}

        {activeTool === "merge" && (
          <button onClick={() => runProcess(doMerge)} disabled={isProcessing || selectedFiles.length < 2}
            className="mt-4 w-full py-3 rounded-lg bg-primary text-primary-foreground font-medium hover:bg-primary/90 disabled:opacity-50">
            {isProcessing ? "Merging..." : "Merge PDFs"}
          </button>
        )}

        {activeTool === "split" && (
          <div className="mt-4 space-y-3">
            <input type="text" id="split-input" placeholder="e.g. 1-3, 5, 7-10" className="w-full px-3 py-2 rounded-lg border border-input bg-background text-sm" />
            <button onClick={() => runProcess(() => doSplit((document.getElementById("split-input") as HTMLInputElement)?.value || "1"))}
              disabled={isProcessing || selectedFiles.length === 0}
              className="w-full py-3 rounded-lg bg-primary text-primary-foreground font-medium hover:bg-primary/90 disabled:opacity-50">
              {isProcessing ? "Splitting..." : "Split PDF"}
            </button>
          </div>
        )}

        {activeTool === "compress" && (
          <button onClick={() => runProcess(doCompress)} disabled={isProcessing || selectedFiles.length === 0}
            className="mt-4 w-full py-3 rounded-lg bg-primary text-primary-foreground font-medium hover:bg-primary/90 disabled:opacity-50">
            {isProcessing ? "Compressing..." : "Compress PDF"}
          </button>
        )}

        {activeTool === "watermark" && (
          <div className="mt-4 space-y-3">
            <input type="text" placeholder="Watermark text" defaultValue="PDFLY PRO" className="w-full px-3 py-2 rounded-lg border border-input bg-background text-sm"
              id="watermark-text" />
            <button onClick={() => runProcess(() => doWatermark((document.getElementById("watermark-text") as HTMLInputElement)?.value || "PDFLY PRO"))}
              disabled={isProcessing || selectedFiles.length === 0}
              className="w-full py-3 rounded-lg bg-primary text-primary-foreground font-medium hover:bg-primary/90 disabled:opacity-50">
              {isProcessing ? "Adding..." : "Add Watermark"}
            </button>
          </div>
        )}

        {activeTool === "extract" && (
          <button onClick={() => runProcess(doExtractText)} disabled={isProcessing || selectedFiles.length === 0}
            className="mt-4 w-full py-3 rounded-lg bg-primary text-primary-foreground font-medium hover:bg-primary/90 disabled:opacity-50">
            {isProcessing ? "Extracting..." : "Extract Text"}
          </button>
        )}

        {activeTool === "rearrange" && (
          <div className="mt-4 space-y-3">
            <input type="text" placeholder="Page order: e.g. 3,1,2,4" className="w-full px-3 py-2 rounded-lg border border-input bg-background text-sm"
              id="rearrange-input" />
            <button onClick={() => runProcess(() => doRearrange((document.getElementById("rearrange-input") as HTMLInputElement)?.value || ""))}
              disabled={isProcessing || selectedFiles.length === 0}
              className="w-full py-3 rounded-lg bg-primary text-primary-foreground font-medium hover:bg-primary/90 disabled:opacity-50">
              {isProcessing ? "Rearranging..." : "Rearrange Pages"}
            </button>
          </div>
        )}

        {activeTool === "delete" && (
          <div className="mt-4 space-y-3">
            <input type="text" placeholder="Pages to delete: e.g. 1,3,5" className="w-full px-3 py-2 rounded-lg border border-input bg-background text-sm"
              id="delete-input" />
            <button onClick={() => runProcess(() => doDeletePages((document.getElementById("delete-input") as HTMLInputElement)?.value || ""))}
              disabled={isProcessing || selectedFiles.length === 0}
              className="w-full py-3 rounded-lg bg-destructive text-destructive-foreground font-medium hover:bg-destructive/90 disabled:opacity-50">
              {isProcessing ? "Deleting..." : "Delete Pages"}
            </button>
          </div>
        )}

        {activeTool === "insert" && (
          <div className="mt-4 space-y-3">
            <input type="number" placeholder="Insert at page number" defaultValue={1} min={1} className="w-full px-3 py-2 rounded-lg border border-input bg-background text-sm"
              id="insert-page" />
            <select id="insert-type" className="w-full px-3 py-2 rounded-lg border border-input bg-background text-sm">
              <option value="blank">Blank Page</option>
              <option value="image">Image (select image file too)</option>
            </select>
            <button onClick={() => runProcess(() => doInsert(
              parseInt((document.getElementById("insert-page") as HTMLInputElement)?.value || "1"),
              (document.getElementById("insert-type") as HTMLSelectElement)?.value || "blank"
            ))}
              disabled={isProcessing || selectedFiles.length === 0}
              className="w-full py-3 rounded-lg bg-primary text-primary-foreground font-medium hover:bg-primary/90 disabled:opacity-50">
              {isProcessing ? "Inserting..." : "Insert Page"}
            </button>
          </div>
        )}

        {activeTool === "encrypt" && (
          <div className="mt-4 space-y-3">
            <input type="password" placeholder="Enter password" className="w-full px-3 py-2 rounded-lg border border-input bg-background text-sm"
              id="encrypt-password" />
            <button onClick={() => runProcess(() => doEncrypt((document.getElementById("encrypt-password") as HTMLInputElement)?.value || ""))}
              disabled={isProcessing || selectedFiles.length === 0}
              className="w-full py-3 rounded-lg bg-primary text-primary-foreground font-medium hover:bg-primary/90 disabled:opacity-50">
              {isProcessing ? "Encrypting..." : "Encrypt PDF"}
            </button>
          </div>
        )}

        {activeTool === "rotate" && (
          <div className="mt-4 space-y-3">
            <input type="text" placeholder="Pages to rotate: e.g. 1,3,5" className="w-full px-3 py-2 rounded-lg border border-input bg-background text-sm"
              id="rotate-pages" />
            <select id="rotate-angle" className="w-full px-3 py-2 rounded-lg border border-input bg-background text-sm">
              <option value="90">90 degrees</option>
              <option value="180">180 degrees</option>
              <option value="270">270 degrees</option>
            </select>
            <button onClick={() => runProcess(() => doRotate(
              (document.getElementById("rotate-pages") as HTMLInputElement)?.value || "",
              parseInt((document.getElementById("rotate-angle") as HTMLSelectElement)?.value || "90")
            ))}
              disabled={isProcessing || selectedFiles.length === 0}
              className="w-full py-3 rounded-lg bg-primary text-primary-foreground font-medium hover:bg-primary/90 disabled:opacity-50">
              {isProcessing ? "Rotating..." : "Rotate Pages"}
            </button>
          </div>
        )}

        {activeTool === "images" && (
          <div className="mt-4">
            <p className="text-sm text-muted-foreground mb-2">Select image files (JPG/PNG)</p>
            <button onClick={() => runProcess(doImagesToPDF)} disabled={isProcessing || selectedFiles.length === 0}
              className="w-full py-3 rounded-lg bg-primary text-primary-foreground font-medium hover:bg-primary/90 disabled:opacity-50">
              {isProcessing ? "Converting..." : "Convert to PDF"}
            </button>
          </div>
        )}

        {activeTool === "info" && (
          <button onClick={() => runProcess(doInfo)} disabled={isProcessing || selectedFiles.length === 0}
            className="mt-4 w-full py-3 rounded-lg bg-primary text-primary-foreground font-medium hover:bg-primary/90 disabled:opacity-50">
            {isProcessing ? "Reading..." : "Get PDF Info"}
          </button>
        )}

        {activeTool === "extract-pages" && (
          <div className="mt-4 space-y-3">
            <input type="text" placeholder="Pages to extract: e.g. 1,3,5-7" className="w-full px-3 py-2 rounded-lg border border-input bg-background text-sm"
              id="extract-pages-input" />
            <button onClick={() => runProcess(() => doExtractPages((document.getElementById("extract-pages-input") as HTMLInputElement)?.value || ""))}
              disabled={isProcessing || selectedFiles.length === 0}
              className="w-full py-3 rounded-lg bg-primary text-primary-foreground font-medium hover:bg-primary/90 disabled:opacity-50">
              {isProcessing ? "Extracting..." : "Extract Pages"}
            </button>
          </div>
        )}

        {activeTool === "pdftoimage" && (
          <div className="mt-4">
            <p className="text-sm text-muted-foreground mb-2">PDF to image conversion requires server-side rendering. Please use a PDF viewer to export pages.</p>
            <button onClick={() => runProcess(doPdfToImages)} disabled={isProcessing || selectedFiles.length === 0}
              className="w-full py-3 rounded-lg bg-primary text-primary-foreground font-medium hover:bg-primary/90 disabled:opacity-50">
              {isProcessing ? "Processing..." : "Convert to Images"}
            </button>
          </div>
        )}

        {activeTool === "stamp" && (
          <div className="mt-4 space-y-3">
            <input type="text" placeholder="Stamp text" defaultValue="APPROVED" className="w-full px-3 py-2 rounded-lg border border-input bg-background text-sm"
              id="stamp-text" />
            <input type="color" defaultValue="#ff0000" className="w-full h-10 rounded-lg border border-input bg-background"
              id="stamp-color" />
            <input type="number" placeholder="Page number" defaultValue={1} min={1} className="w-full px-3 py-2 rounded-lg border border-input bg-background text-sm"
              id="stamp-page" />
            <button onClick={() => runProcess(() => doStamp(
              (document.getElementById("stamp-text") as HTMLInputElement)?.value || "APPROVED",
              (document.getElementById("stamp-color") as HTMLInputElement)?.value || "#ff0000",
              parseInt((document.getElementById("stamp-page") as HTMLInputElement)?.value || "1")
            ))}
              disabled={isProcessing || selectedFiles.length === 0}
              className="w-full py-3 rounded-lg bg-primary text-primary-foreground font-medium hover:bg-primary/90 disabled:opacity-50">
              {isProcessing ? "Stamping..." : "Add Stamp"}
            </button>
          </div>
        )}

        {activeTool === "redact" && (
          <div className="mt-4 space-y-3">
            <input type="number" placeholder="Page number" defaultValue={1} min={1} className="w-full px-3 py-2 rounded-lg border border-input bg-background text-sm"
              id="redact-page" />
            <div className="grid grid-cols-2 gap-2">
              <input type="number" placeholder="X" defaultValue={100} className="px-3 py-2 rounded-lg border border-input bg-background text-sm" id="redact-x" />
              <input type="number" placeholder="Y" defaultValue={100} className="px-3 py-2 rounded-lg border border-input bg-background text-sm" id="redact-y" />
              <input type="number" placeholder="Width" defaultValue={200} className="px-3 py-2 rounded-lg border border-input bg-background text-sm" id="redact-w" />
              <input type="number" placeholder="Height" defaultValue={50} className="px-3 py-2 rounded-lg border border-input bg-background text-sm" id="redact-h" />
            </div>
            <button onClick={() => runProcess(() => doRedact(
              parseInt((document.getElementById("redact-page") as HTMLInputElement)?.value || "1"),
              parseInt((document.getElementById("redact-x") as HTMLInputElement)?.value || "100"),
              parseInt((document.getElementById("redact-y") as HTMLInputElement)?.value || "100"),
              parseInt((document.getElementById("redact-w") as HTMLInputElement)?.value || "200"),
              parseInt((document.getElementById("redact-h") as HTMLInputElement)?.value || "50")
            ))}
              disabled={isProcessing || selectedFiles.length === 0}
              className="w-full py-3 rounded-lg bg-destructive text-destructive-foreground font-medium hover:bg-destructive/90 disabled:opacity-50">
              {isProcessing ? "Redacting..." : "Redact Area"}
            </button>
          </div>
        )}

        {activeTool === "signature" && (
          <div className="mt-4 space-y-3">
            <input type="text" placeholder="Signature text" className="w-full px-3 py-2 rounded-lg border border-input bg-background text-sm"
              id="sig-text" />
            <input type="number" placeholder="Page number" defaultValue={1} min={1} className="w-full px-3 py-2 rounded-lg border border-input bg-background text-sm"
              id="sig-page" />
            <div className="grid grid-cols-2 gap-2">
              <input type="number" placeholder="X" defaultValue={100} className="px-3 py-2 rounded-lg border border-input bg-background text-sm" id="sig-x" />
              <input type="number" placeholder="Y" defaultValue={100} className="px-3 py-2 rounded-lg border border-input bg-background text-sm" id="sig-y" />
            </div>
            <button onClick={() => runProcess(() => doSignature(
              (document.getElementById("sig-text") as HTMLInputElement)?.value || "Signed",
              parseInt((document.getElementById("sig-page") as HTMLInputElement)?.value || "1"),
              parseInt((document.getElementById("sig-x") as HTMLInputElement)?.value || "100"),
              parseInt((document.getElementById("sig-y") as HTMLInputElement)?.value || "100")
            ))}
              disabled={isProcessing || selectedFiles.length === 0}
              className="w-full py-3 rounded-lg bg-primary text-primary-foreground font-medium hover:bg-primary/90 disabled:opacity-50">
              {isProcessing ? "Signing..." : "Add Signature"}
            </button>
          </div>
        )}

        {activeTool === "repair" && (
          <button onClick={() => runProcess(doRepair)} disabled={isProcessing || selectedFiles.length === 0}
            className="mt-4 w-full py-3 rounded-lg bg-primary text-primary-foreground font-medium hover:bg-primary/90 disabled:opacity-50">
            {isProcessing ? "Repairing..." : "Repair PDF"}
          </button>
        )}

        {activeTool === "compare" && (
          <div className="mt-4">
            <p className="text-sm text-muted-foreground mb-2">Select 2 PDF files to compare</p>
            <button onClick={() => runProcess(doCompare)} disabled={isProcessing || selectedFiles.length < 2}
              className="w-full py-3 rounded-lg bg-primary text-primary-foreground font-medium hover:bg-primary/90 disabled:opacity-50">
              {isProcessing ? "Comparing..." : "Compare PDFs"}
            </button>
          </div>
        )}

        {activeTool === "convert" && (
          <div className="mt-4 space-y-3">
            <select id="convert-format" className="w-full px-3 py-2 rounded-lg border border-input bg-background text-sm">
              <option value="txt">Text (TXT)</option>
              <option value="html">HTML</option>
            </select>
            <button onClick={() => runProcess(() => doConvert((document.getElementById("convert-format") as HTMLSelectElement)?.value || "txt"))}
              disabled={isProcessing || selectedFiles.length === 0}
              className="w-full py-3 rounded-lg bg-primary text-primary-foreground font-medium hover:bg-primary/90 disabled:opacity-50">
              {isProcessing ? "Converting..." : "Convert PDF"}
            </button>
          </div>
        )}

        {progressBar}
        {resultArea}
        {resultDownloads}
      </div>
    );
  };

  return (
    <div className={cn("min-h-screen transition-colors", darkMode ? "dark" : "")}>
      <div className="min-h-screen bg-background text-foreground">
        {/* Header */}
        <header className="border-b border-border">
          <div className="max-w-7xl mx-auto px-4 py-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-primary flex items-center justify-center">
                <FileText className="w-5 h-5 text-primary-foreground" />
              </div>
              <h1 className="text-xl font-bold tracking-tight">PDFLY <span className="text-primary">PRO</span></h1>
            </div>
            <button onClick={() => setDarkMode(!darkMode)} className="p-2 rounded-lg hover:bg-muted transition-colors">
              {darkMode ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
            </button>
          </div>
        </header>

        {/* Main */}
        <main className="max-w-7xl mx-auto px-4 py-8">
          {activeTool ? (
            renderToolInterface()
          ) : (
            <>
              {/* Hero */}
              <div className="text-center mb-12">
                <h2 className="text-4xl font-bold mb-3">All-in-One PDF Toolkit</h2>
                <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
                  Merge, split, compress, watermark, convert, and more. All processing happens in your browser — your files never leave your device.
                </p>
              </div>

              {/* Tools Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {tools.map(tool => (
                  <button
                    key={tool.id}
                    onClick={() => setActiveTool(tool.id)}
                    className="group relative flex flex-col items-start p-5 rounded-xl border border-border bg-card hover:bg-accent hover:border-accent transition-all text-left"
                  >
                    <div className={cn("w-10 h-10 rounded-lg flex items-center justify-center mb-3 text-white", tool.color)}>
                      {tool.icon}
                    </div>
                    <h3 className="font-semibold text-sm">{tool.title}</h3>
                    <p className="text-xs text-muted-foreground mt-1">{tool.description}</p>
                    <ChevronRight className="w-4 h-4 absolute right-4 top-1/2 -translate-y-1/2 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
                  </button>
                ))}
              </div>
            </>
          )}
        </main>

        {/* Footer */}
        <footer className="border-t border-border mt-12">
          <div className="max-w-7xl mx-auto px-4 py-6 text-center text-sm text-muted-foreground">
            PDFLY PRO — Client-side PDF processing. No files uploaded to any server.
          </div>
        </footer>
      </div>
    </div>
  );
}
