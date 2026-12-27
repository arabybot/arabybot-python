import matplotlib, sys
matplotlib.use('Agg'); import matplotlib.pyplot as plt, matplotlib.font_manager as fm
for f in ('Regular','Bold'): fm.fontManager.addfont(f'/w/IBMPlexSansArabic-{f}.ttf')
plt.rcParams['font.family']='IBM Plex Sans Arabic'; v=matplotlib.__version__; print(v)
fig,ax=plt.subplots(1,2,figsize=(12,4.6))
ax[0].bar(['القاهرة','الرياض','دبي','الدار البيضاء'],[1500,1250,900,640],label='عدد الطلبات'); ax[0].set_title('الطلبات حسب المدينة في 2026'); ax[0].set_ylabel('عدد الطلبات (بالألف)'); ax[0].legend()
ax[1].plot([1,2,3,4],[3,5,4,8],label='مبيعات iPhone 17'); ax[1].plot([1,2,3,4],[2,3,5,6],label='المرتجعات 1,500'); ax[1].set_title('iPhone 17 متوفر الآن بخصم 20%'); ax[1].legend(); ax[1].annotate('أعلى نقطة\nفي ديسمبر',(4,8),(2.4,7),arrowprops=dict(arrowstyle='->'))
fig.savefig(f'/o/s/m-{v}.png',dpi=90); fig.savefig(f'/o/s/m-{v}.svg'); fig.savefig(f'/o/s/m-{v}.pdf')
