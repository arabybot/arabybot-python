package main
import ("os";"fmt";"github.com/go-pdf/fpdf")
func main(){ b,_:=os.ReadFile("../t.txt"); T:=string(b); O:=os.Getenv("O")+"/s/"
 for _,r:=range []bool{false,true}{ p:=fpdf.NewCustom(&fpdf.InitType{UnitStr:"pt",Size:fpdf.SizeType{Wd:560,Ht:200}}); p.SetAutoPageBreak(false,0); p.AddUTF8Font("A","","../Amiri.ttf"); p.SetMargins(6,6,6); p.AddPage(); p.SetFont("A","",20); n:="go-fpdf"; if r { p.RTL(); n="go-fpdf_rtl" }; p.CellFormat(0,40,T,"",0,"L",false,0,""); fmt.Println(n,p.OutputFileAndClose(O+n+".pdf")) } }
