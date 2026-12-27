package main
import ("os";"fmt";"github.com/fogleman/gg";"github.com/go-pdf/fpdf";"github.com/signintech/gopdf")
func main(){ b,_:=os.ReadFile("../t.txt"); T:=string(b); O:=os.Getenv("O")+"/s/"
 c:=gg.NewContext(1000,110); c.SetRGB(1,1,1); c.Clear(); c.SetRGB(0,0,0); if e:=c.LoadFontFace("../Amiri.ttf",44);e!=nil{fmt.Println(e)}; c.DrawString(T,20,70); c.SavePNG(O+"go-gg.png")
 p:=fpdf.NewCustom(&fpdf.InitType{UnitStr:"pt",Size:fpdf.SizeType{Wd:420,Ht:60}}); p.AddUTF8Font("A","","../Amiri.ttf"); p.SetMargins(6,6,6); p.AddPage(); p.SetFont("A","",22); p.Cell(0,30,T); fmt.Println("gofpdf",p.OutputFileAndClose(O+"go-fpdf.pdf"))
 q:=gopdf.GoPdf{}; q.Start(gopdf.Config{PageSize:gopdf.Rect{W:420,H:60}}); q.AddPage(); fmt.Println(q.AddTTFFont("A","../Amiri.ttf")); q.SetFont("A","",22); q.SetXY(10,12); fmt.Println(q.Cell(nil,T)); fmt.Println("gopdf",q.WritePdf(O+"go-gopdf.pdf")) }
