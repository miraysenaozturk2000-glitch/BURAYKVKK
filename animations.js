// Tüm madde onay butonlarını ve PDF indirme butonunu seç
const onayButtons = document.querySelectorAll('.onay-btn');
const pdfIndirBtn = document.getElementById('pdf-indir-btn');
const isciForm = document.getElementById('isci-form');
const hataMesaji = document.getElementById('hata-mesaji');
const isciImzaYeri = document.getElementById('isci-imza-yeri');
const adSoyadInput = document.getElementById('adSoyad');
const tcKimlikInput = document.getElementById('tcKimlik');
const adresInput = document.getElementById('adres');

// Onay durumunu tutacak nesne
const onayDurumu = {};
const toplamMaddeSayisi = onayButtons.length;

// Sayfa yüklendiğinde tüm maddelerin onay durumunu false olarak ayarla
onayButtons.forEach(button => {
    const maddeNo = button.getAttribute('data-madde');
    onayDurumu[maddeNo] = false;
});

// Onay butonlarına tıklama olayı ekle
onayButtons.forEach(button => {
    button.addEventListener('click', function() {
        const maddeNo = this.getAttribute('data-madde');
        
        // Maddeyi onaylanmış olarak işaretle
        onayDurumu[maddeNo] = true;
        
        // Butonun stilini değiştir
        this.classList.add('onaylandi');
        this.textContent = 'ONAYLANDI';
        this.disabled = true;

        // PDF indirme butonunun durumunu kontrol et
        checkFormValidity();
    });
});

// Form alanlarındaki değişiklikleri izle
isciForm.addEventListener('input', checkFormValidity);

// Formun geçerliliğini kontrol eden fonksiyon
function checkFormValidity() {
    // 1. Tüm alanlar doldurulmuş mu?
    const isciBilgileriDolu = adSoyadInput.value.trim() !== '' && 
                             tcKimlikInput.value.trim() !== '' && 
                             adresInput.value.trim() !== '' &&
                             tcKimlikInput.checkValidity(); // TC Kimlik No format kontrolü

    // 2. Tüm maddeler onaylanmış mı?
    const tumMaddelerOnayli = Object.values(onayDurumu).every(status => status === true);

    // PDF indirme butonunun durumunu ayarla
    if (isciBilgileriDolu && tumMaddelerOnayli) {
        pdfIndirBtn.disabled = false;
        hataMesaji.style.display = 'none';
        // İşçi imza alanını doldur
        isciImzaYeri.textContent = adSoyadInput.value.trim() + ' (Okudum, anladım. Onaylıyorum)';
    } else {
        pdfIndirBtn.disabled = true;
        // Hata mesajını sadece PDF indirme butonu tıklandığında gösterelim, sürekli göstermek kullanıcıyı rahatsız edebilir.
        // Ancak ben burada kontrolü sürekli yapıyorum.
    }
}

// PDF indirme butonuna tıklama olayı ekle
pdfIndirBtn.addEventListener('click', function() {
    if (pdfIndirBtn.disabled) {
        hataMesaji.textContent = 'Lütfen tüm alanları doldurun ve tüm maddeleri onaylayın.';
        hataMesaji.style.display = 'block';
        return;
    }

    // PDF oluşturma işlemi
    hataMesaji.style.display = 'none';
    this.textContent = 'PDF Oluşturuluyor...';
    this.disabled = true;

    // İşçi bilgilerini formdan alıp sözleşme içine yerleştirme (PDF için)
    const adSoyad = adSoyadInput.value.trim();
    const tcKimlik = tcKimlikInput.value.trim();
    const adres = adresInput.value.trim();

    // PDF'e dahil edilecek HTML içeriğini hazırlama
    const pdfContent = document.querySelector('.container').cloneNode(true);
    
    // Form alanlarını statik metinlerle değiştir
    const isciBilgiDiv = pdfContent.querySelector('.isci-bilgi');
    if (isciBilgiDiv) {
        let isciHTML = `
            <h3>İŞÇİ</h3>
            <p><strong>Adı Soyadı:</strong> ${adSoyad}</p>
            <p><strong>T.C. Kimlik No:</strong> ${tcKimlik}</p>
            <p><strong>Adresi:</strong> ${adres}</p>
            <p class="isci-anma">(Bundan böyle “İŞÇİ” olarak anılacaktır.)</p>
        `;
        // Orijinal formu kaldır, statik metni ekle
        const originalForm = isciBilgiDiv.querySelector('#isci-form');
        if (originalForm) {
            originalForm.remove();
        }
        isciBilgiDiv.insertAdjacentHTML('afterbegin', isciHTML);
    }
    
    // Onay butonlarını kaldır ve onay metnini ekle (PDF çıktısında CSS ile gizlendiği için bu adım opsiyonel, ancak daha temiz bir çıktı için yapalım)
    pdfContent.querySelectorAll('.madde').forEach(maddeDiv => {
        const onayBtn = maddeDiv.querySelector('.onay-btn');
        if (onayBtn) {
            onayBtn.remove();
            // Onay durumunu gösteren metni ekleyebiliriz, ancak imza alanında belirtildiği için gerek yok.
        }
    });

    // İmza alanını düzenle
    const imzaYeriIsci = pdfContent.querySelector('#isci-imza-yeri');
    if (imzaYeriIsci) {
        imzaYeriIsci.textContent = adSoyad + ' (Okudum, anladım. Onaylıyorum)';
        imzaYeriIsci.style.borderBottom = 'none'; // PDF çıktısı için alt çizgiyi kaldır
    }

    // PDF indirme butonunu kaldır
    const actionsSection = pdfContent.querySelector('.actions');
    if (actionsSection) {
        actionsSection.remove();
    }

    // PDF oluşturma
    html2canvas(pdfContent, {
        scale: 2, // Daha yüksek çözünürlük için
        useCORS: true,
        allowTaint: true,
        logging: false
    }).then(canvas => {
        const imgData = canvas.toDataURL('image/png');
        const pdf = new jspdf.jsPDF('p', 'mm', 'a4');
        const imgProps = pdf.getImageProperties(imgData);
        const pdfWidth = pdf.internal.pageSize.getWidth();
        const pdfHeight = (imgProps.height * pdfWidth) / imgProps.width;
        
        let position = 0;
        let heightLeft = pdfHeight;

        pdf.addImage(imgData, 'PNG', 0, position, pdfWidth, pdfHeight);
        heightLeft -= pdf.internal.pageSize.getHeight();

        while (heightLeft >= 0) {
            position = heightLeft - pdfHeight;
            pdf.addPage();
            pdf.addImage(imgData, 'PNG', 0, position, pdfWidth, pdfHeight);
            heightLeft -= pdf.internal.pageSize.getHeight();
        }

        pdf.save('KVKK_Sozlesmesi_' + adSoyad.replace(/\s/g, '_') + '.pdf');

        // Butonu eski haline getir
        pdfIndirBtn.textContent = 'Onaylı Sözleşmeyi PDF Olarak İndir';
        pdfIndirBtn.disabled = false;
    }).catch(error => {
        console.error('PDF oluşturulurken bir hata oluştu:', error);
        hataMesaji.textContent = 'PDF oluşturulurken bir hata oluştu. Lütfen tekrar deneyin.';
        hataMesaji.style.display = 'block';
        pdfIndirBtn.textContent = 'Onaylı Sözleşmeyi PDF Olarak İndir';
        pdfIndirBtn.disabled = false;
    });
});

// Başlangıçta formu kontrol et
checkFormValidity();
