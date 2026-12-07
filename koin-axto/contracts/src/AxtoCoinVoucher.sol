// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {ERC1155} from "@openzeppelin/contracts/token/ERC1155/ERC1155.sol";
import {ERC2981} from "@openzeppelin/contracts/token/common/ERC2981.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {IERC20Metadata} from "@openzeppelin/contracts/token/ERC20/extensions/IERC20Metadata.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";

interface IFeedHarga {
    function latestRoundData() external view returns (uint80, int256, uint256, uint256, uint80);
    function decimals() external view returns (uint8);
}

/**
 * @title AXTO Coin — voucher presale yang menjadi pasarnya sendiri (Base). Semua aturan di kontrak; tidak ada server.
 * @notice Pemilik, 1–2 Des 2026: „coinaxto jgn di kaitkan ke cf dan axto.io, biarkan smart contract yg bermain“ · „Koin axto
 *  tidak bisa di pakai untuk beli NFT … wajib bisa di beli dengan coin apapun yg di dukung opensea … gas d tanggung pembeli“ ·
 *  „Klo pembeli menjual lagi coinaxto sebelum dex, maka yg di Terima pembeli 50% dari yg di bayarkan … beli 1 axto di harga
 *  $10 … hanya menerima $5“ · „Pembeli hanya bisa swap dengan coin yg dia pakai saat beli, klo beli make doge, jualnya nerima
 *  nya juga doge, tp di potong 50% … Perkuat keamanan … jangan sampe bocor, hanya coin axto yg valid proses pembelian di
 *  blockchain nya yg bisa menjual ulang coin axto“ · „Jual langsung 50jt coinaxto … supply nya 100jt“.
 *
 *  - 50.000.000 voucher (token id 1, 1 voucher = 1 AXTO) dicetak SEKALI ke `penjual`. Suplai AXTO seluruhnya 100 jt.
 *  - Setiap pembelian sah menjadi satu LOT: pembeli, koin pembayaran (ETH atau token ERC-20 yang didaftarkan owner dengan
 *    oracle Chainlink), jumlah voucher, dan TITIPAN = 50 % dari yang dibayar, disimpan di kontrak dalam koin yang SAMA.
 *     · `beli` / `beliDenganToken`: langsung dari wallet, $10 per voucher menurut oracle (pemeriksaan harga basi & sequencer).
 *     · `catatPembelian`: penjualan OpenSea dicatat `pencatat` sambil menyetor titipan 50 % dalam koin yang diterima penjual.
 *  - Sebelum DEX, satu-satunya jalan keluar: `jualKembali(lot, jumlah)` oleh pembeli lot itu — menerima titipan bagian itu
 *    (50 % dari yang dibayar) dalam koin pembayaran yang sama; voucher kembali ke stok penjual. Voucher TIDAK bisa
 *    dipindah antarpengguna sebelum DEX, jadi hanya voucher dari pembelian sah yang bisa dijual ulang.
 *  - Titipan dikunci per koin; owner tidak bisa menariknya sebelum DEX; tidak ada jeda/penghentian jual kembali; kontrak
 *    tidak bisa diubah. Token potong-saat-transfer ditolak. Tidak ada fungsi tukar NFT.
 *  - `bukaDex` (owner, satu arah): jual kembali & penjualan langsung berhenti, voucher bebas dipindah dan ditebus 1:1
 *    menjadi AXTO ERC-20 dari stok yang disetor owner, sisa titipan boleh ditarik owner.
 */
contract AxtoCoinVoucher is ERC1155, ERC2981, Ownable, ReentrancyGuard {
    using SafeERC20 for IERC20;

    uint256 public constant ID = 1;
    uint256 public constant TOTAL = 50_000_000;
    uint256 public constant SUPLAI_AXTO = 100_000_000;
    /// @notice Harga presale per voucher dalam sen dolar AS ($10,00).
    uint256 public constant HARGA_SEN = 1000;
    /// @notice Yang diterima saat menjual kembali sebelum DEX, persen dari yang dibayar.
    uint256 public constant KEMBALI_PERSEN = 50;
    uint256 public constant TUNGGU_SEQUENCER = 1 hours;
    /// @notice Alamat yang mewakili ETH sebagai koin pembayaran.
    address public constant ETH = address(0);
    /// @dev Conduit OpenSea (Seaport 1.6) — alamat sama di semua jaringan.
    address public constant CONDUIT = 0x1E0049783F008A0085193E00003D00cd54003c71;

    string public constant name = "AXTO Coin";
    string public constant symbol = "AXTO";

    struct KoinBayar {
        IFeedHarga feed; // Chainlink <koin>/USD
        uint32 umurMaks; // detik
        uint8 desimal; // desimal koin
        bool aktif;
    }

    struct Lot {
        address pembeli;
        address koin;
        uint128 sisa; // voucher yang masih bisa dijual kembali
        uint256 titipan; // titipan tersisa untuk `sisa` (koin yang sama)
    }

    address public immutable penjual;
    address public immutable bakar;
    /// @notice Feed status sequencer Base (Chainlink); alamat nol = tidak diperiksa (hanya untuk uji).
    IFeedHarga public immutable feedSequencer;
    address public pencatat;
    bool public dexBuka;
    IERC20 public axto;

    mapping(address => KoinBayar) public koinBayar;
    Lot[] public lot;
    mapping(address => uint256[]) private _lotMilik;
    /// @notice Per koin: titipan yang dikunci untuk jual kembali, dan bagian owner yang belum dikirim.
    mapping(address => uint256) public titipanTerkunci;
    mapping(address => uint256) public pendapatanOwner;
    mapping(bytes32 => bool) public penjualanTercatat;
    string private _contractUri;
    bool private _pindahSah;

    event Dibeli(uint256 indexed lotId, address indexed pembeli, address indexed koin, uint256 jumlah, uint256 dibayar);
    event PembelianTercatat(uint256 indexed lotId, address indexed pembeli, address indexed koin, uint256 jumlah, uint256 dibayar, bytes32 idJual);
    event JualKembali(uint256 indexed lotId, address indexed pembeli, address indexed koin, uint256 jumlah, uint256 diterima);
    event KoinBayarDiatur(address indexed koin, address feed, uint32 umurMaks, bool aktif);
    event DexDibuka(address indexed axto, uint256 waktu);
    event Ditebus(address indexed dari, uint256 jumlah);
    event PencatatDiganti(address pencatat);

    error BelumDex();
    error SudahDex();
    error JumlahTidakSah();
    error KoinTidakDiterima();
    error BayarKurang();
    error StokHabis();
    error HargaTidakSah();
    error BukanPencatat();
    error BukanPembeliLot();
    error SudahTercatat();
    error TokenPotongTransfer();
    error TidakBolehSebelumDex();
    error KirimGagal();

    constructor(
        address penjual_,
        address admin_,
        address bakar_,
        address pencatat_,
        address feedEthUsd_,
        address feedSequencer_,
        string memory uri_,
        string memory contractUri_
    ) ERC1155(uri_) Ownable(admin_) {
        require(penjual_ != address(0) && admin_ != address(0) && bakar_ != address(0) && pencatat_ != address(0) && feedEthUsd_ != address(0), "alamat nol");
        penjual = penjual_;
        bakar = bakar_;
        pencatat = pencatat_;
        feedSequencer = IFeedHarga(feedSequencer_);
        _contractUri = contractUri_;
        koinBayar[ETH] = KoinBayar(IFeedHarga(feedEthUsd_), 3 hours, 18, true);
        emit KoinBayarDiatur(ETH, feedEthUsd_, 3 hours, true);
        _setDefaultRoyalty(admin_, 250);
        _mint(penjual_, ID, TOTAL, "");
    }

    // ───────────────────────────── harga ─────────────────────────────

    /// @notice Harga satu voucher ($10) dalam satuan terkecil `koin` menurut oracle Chainlink saat ini.
    function harga(address koin) public view returns (uint256) {
        KoinBayar memory k = koinBayar[koin];
        if (!k.aktif) revert KoinTidakDiterima();
        if (address(feedSequencer) != address(0)) {
            (, int256 status, uint256 mulai,,) = feedSequencer.latestRoundData();
            if (status != 0 || block.timestamp - mulai <= TUNGGU_SEQUENCER) revert HargaTidakSah();
        }
        (, int256 p,, uint256 diperbarui,) = k.feed.latestRoundData();
        if (p <= 0 || diperbarui > block.timestamp || block.timestamp - diperbarui > k.umurMaks) revert HargaTidakSah();
        uint8 fd = k.feed.decimals();
        // (HARGA_SEN / 100) USD ÷ (p / 10^fd) USD per koin × 10^desimal
        return (HARGA_SEN * (10 ** fd) * (10 ** k.desimal)) / (100 * uint256(p));
    }

    // ───────────────────────────── beli ─────────────────────────────

    /// @notice Beli dengan ETH langsung dari wallet. Kelebihan bayar dikembalikan. Gas ditanggung pembeli.
    function beli(uint256 jumlah) external payable nonReentrant returns (uint256 lotId) {
        uint256 biaya = _cekBeli(ETH, jumlah);
        if (msg.value < biaya) revert BayarKurang();
        lotId = _lotBaru(msg.sender, ETH, jumlah, biaya);
        _pindahSahDari(penjual, msg.sender, jumlah);
        emit Dibeli(lotId, msg.sender, ETH, jumlah, biaya);
        if (msg.value > biaya) _kirim(ETH, msg.sender, msg.value - biaya);
    }

    /// @notice Beli dengan token ERC-20 yang diterima (persetujuan `approve` dulu). `maksBayar` melindungi dari perubahan harga.
    function beliDenganToken(address koin, uint256 jumlah, uint256 maksBayar) external nonReentrant returns (uint256 lotId) {
        if (koin == ETH) revert KoinTidakDiterima();
        uint256 biaya = _cekBeli(koin, jumlah);
        if (biaya > maksBayar) revert BayarKurang();
        _tarikToken(koin, msg.sender, biaya);
        lotId = _lotBaru(msg.sender, koin, jumlah, biaya);
        _pindahSahDari(penjual, msg.sender, jumlah);
        emit Dibeli(lotId, msg.sender, koin, jumlah, biaya);
    }

    /**
     * @notice Mencatat satu penjualan OpenSea yang sudah terjadi di rantai (penjual → pembeli). Pencatat menyetor titipan
     *  50 % dari `dibayar` dalam `koin` yang diterima penjual (ETH lewat `msg.value`, token lewat `approve`). Idempoten.
     */
    function catatPembelian(address pembeli, uint256 jumlah, address koin, uint256 dibayar, bytes32 idJual) external payable nonReentrant returns (uint256 lotId) {
        if (msg.sender != pencatat && msg.sender != owner()) revert BukanPencatat();
        if (dexBuka) revert SudahDex();
        if (!koinBayar[koin].aktif) revert KoinTidakDiterima();
        if (penjualanTercatat[idJual]) revert SudahTercatat();
        if (jumlah == 0 || dibayar == 0 || pembeli == penjual || pembeli == bakar || pembeli == address(0)) revert JumlahTidakSah();
        uint256 setor = (dibayar * KEMBALI_PERSEN) / 100;
        if (koin == ETH) {
            if (msg.value != setor) revert JumlahTidakSah();
        } else {
            if (msg.value != 0) revert JumlahTidakSah();
            _tarikToken(koin, msg.sender, setor);
        }
        if (balanceOf(pembeli, ID) < _sisaMilik(pembeli) + jumlah) revert JumlahTidakSah();
        penjualanTercatat[idJual] = true;
        lotId = lot.length;
        lot.push(Lot(pembeli, koin, uint128(jumlah), setor));
        _lotMilik[pembeli].push(lotId);
        titipanTerkunci[koin] += setor;
        emit PembelianTercatat(lotId, pembeli, koin, jumlah, dibayar, idJual);
    }

    // ───────────────────────────── jual kembali ─────────────────────────────

    /// @notice Jual kembali sebelum DEX: menerima 50 % dari yang dibayar, dalam koin pembayaran yang sama. Gas oleh penjual.
    function jualKembali(uint256 lotId, uint256 jumlah) external nonReentrant {
        if (dexBuka) revert SudahDex();
        if (lotId >= lot.length) revert JumlahTidakSah();
        Lot storage l = lot[lotId];
        if (l.pembeli != msg.sender) revert BukanPembeliLot();
        uint256 s = l.sisa;
        if (jumlah == 0 || jumlah > s) revert JumlahTidakSah();
        uint256 terima = jumlah == s ? l.titipan : (l.titipan * jumlah) / s;
        address koin = l.koin;
        l.sisa = uint128(s - jumlah);
        l.titipan -= terima;
        titipanTerkunci[koin] -= terima;
        _pindahSahDari(msg.sender, penjual, jumlah);
        emit JualKembali(lotId, msg.sender, koin, jumlah, terima);
        if (terima > 0) _kirim(koin, msg.sender, terima);
    }

    // ───────────────────────────── baca ─────────────────────────────

    function jumlahLot() external view returns (uint256) {
        return lot.length;
    }

    function lotMilik(address pembeli) external view returns (uint256[] memory) {
        return _lotMilik[pembeli];
    }

    function contractURI() external view returns (string memory) {
        return _contractUri;
    }

    // ───────────────────────────── owner ─────────────────────────────

    /// @notice Daftarkan/ubah koin pembayaran (token ERC-20 di Base + oracle Chainlink <koin>/USD). Lot lama tidak terpengaruh.
    function aturKoinBayar(address koin, address feed, uint32 umurMaks, bool aktif) external onlyOwner {
        require(feed != address(0) && umurMaks >= 60 && umurMaks <= 2 days, "feed");
        uint8 d = koin == ETH ? 18 : IERC20Metadata(koin).decimals();
        koinBayar[koin] = KoinBayar(IFeedHarga(feed), umurMaks, d, aktif);
        emit KoinBayarDiatur(koin, feed, umurMaks, aktif);
    }

    function setPencatat(address p) external onlyOwner {
        require(p != address(0), "alamat nol");
        pencatat = p;
        emit PencatatDiganti(p);
    }

    function setURI(string calldata uri_, string calldata contractUri_) external onlyOwner {
        _setURI(uri_);
        _contractUri = contractUri_;
    }

    /// @notice Mengirim bagian owner (50 % penjualan langsung) dalam koin itu ke owner. Siapa pun boleh memicunya.
    function kirimPendapatan(address koin) external nonReentrant {
        uint256 n = pendapatanOwner[koin];
        if (n == 0) revert JumlahTidakSah();
        pendapatanOwner[koin] = 0;
        _kirim(koin, owner(), n);
    }

    /// @notice Owner menarik dana bebas (bukan titipan & bukan bagian owner yang tercatat); seluruh titipan hanya setelah DEX.
    function tarikBebas(address koin, address ke, uint256 jumlah) external onlyOwner nonReentrant {
        uint256 saldo = koin == ETH ? address(this).balance : IERC20(koin).balanceOf(address(this));
        uint256 terkunci = (dexBuka ? 0 : titipanTerkunci[koin]) + pendapatanOwner[koin];
        if (jumlah == 0 || saldo < terkunci || jumlah > saldo - terkunci) revert JumlahTidakSah();
        _kirim(koin, ke, jumlah);
    }

    /// @notice Satu arah: penebusan ke AXTO ERC-20; jual kembali & penjualan langsung berhenti; titipan bebas.
    function bukaDex(address axto_) external onlyOwner {
        if (dexBuka) revert SudahDex();
        require(axto_ != address(0), "alamat nol");
        dexBuka = true;
        axto = IERC20(axto_);
        emit DexDibuka(axto_, block.timestamp);
    }

    /// @notice Tebus voucher menjadi AXTO ERC-20 (18 desimal) setelah DEX dibuka.
    function tebus(uint256 jumlah) external nonReentrant {
        if (!dexBuka) revert BelumDex();
        if (jumlah == 0) revert JumlahTidakSah();
        _burn(msg.sender, ID, jumlah);
        axto.safeTransfer(msg.sender, jumlah * 1e18);
        emit Ditebus(msg.sender, jumlah);
    }

    receive() external payable {}

    // ───────────────────────────── internal ─────────────────────────────

    function _cekBeli(address koin, uint256 jumlah) private view returns (uint256) {
        if (dexBuka) revert SudahDex();
        if (jumlah == 0 || jumlah > type(uint128).max) revert JumlahTidakSah();
        if (balanceOf(penjual, ID) < jumlah) revert StokHabis();
        return jumlah * harga(koin);
    }

    function _lotBaru(address pembeli, address koin, uint256 jumlah, uint256 dibayar) private returns (uint256 lotId) {
        uint256 t = (dibayar * KEMBALI_PERSEN) / 100;
        lotId = lot.length;
        lot.push(Lot(pembeli, koin, uint128(jumlah), t));
        _lotMilik[pembeli].push(lotId);
        titipanTerkunci[koin] += t;
        pendapatanOwner[koin] += dibayar - t;
    }

    function _sisaMilik(address pembeli) private view returns (uint256 n) {
        uint256[] storage ids = _lotMilik[pembeli];
        for (uint256 i; i < ids.length; ++i) n += lot[ids[i]].sisa;
    }

    /// @dev Tarik tepat `n` token; token yang memotong saat transfer ditolak (titipan harus utuh).
    function _tarikToken(address koin, address dari, uint256 n) private {
        uint256 awal = IERC20(koin).balanceOf(address(this));
        IERC20(koin).safeTransferFrom(dari, address(this), n);
        if (IERC20(koin).balanceOf(address(this)) - awal != n) revert TokenPotongTransfer();
    }

    function _kirim(address koin, address ke, uint256 n) private {
        if (koin == ETH) {
            (bool ok,) = payable(ke).call{value: n}("");
            if (!ok) revert KirimGagal();
        } else {
            IERC20(koin).safeTransfer(ke, n);
        }
    }

    /// @dev Pemindahan oleh kontrak sendiri tanpa panggilan balik ke penerima (tidak ada celah masuk ulang).
    function _pindahSahDari(address from, address to, uint256 jumlah) private {
        uint256[] memory ids = new uint256[](1);
        uint256[] memory vals = new uint256[](1);
        ids[0] = ID;
        vals[0] = jumlah;
        _pindahSah = true;
        _update(from, to, ids, vals);
        _pindahSah = false;
    }

    function isApprovedForAll(address account, address operator) public view override returns (bool) {
        if (operator == CONDUIT && account == penjual) return true;
        return super.isApprovedForAll(account, operator);
    }

    /// @dev Sebelum DEX hanya penjualan dari penjual (OpenSea/langsung) dan jalan resmi kontrak (beli/jual kembali) yang sah.
    function _update(address from, address to, uint256[] memory ids, uint256[] memory values) internal override {
        if (!dexBuka && !_pindahSah && from != address(0) && to != address(0) && from != penjual) revert TidakBolehSebelumDex();
        super._update(from, to, ids, values);
    }

    function supportsInterface(bytes4 interfaceId) public view override(ERC1155, ERC2981) returns (bool) {
        return super.supportsInterface(interfaceId);
    }
}
